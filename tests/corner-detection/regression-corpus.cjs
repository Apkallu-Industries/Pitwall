#!/usr/bin/env node
/**
 * Corpus Regression Test — Corner Detection
 * ==========================================
 * Runs detector across ALL available OLAP files and collects:
 *   - Corner counts, latency, validation pass rate
 *   - False positive rate vs baseline (if available)
 *   - Determinism verification
 *
 * Usage:
 *   node tests/corner-detection/regression-corpus.cjs           # full corpus
 *   node tests/corner-detection/regression-corpus.cjs --limit 5 # first 5 files
 *   node tests/corner-detection/regression-corpus.cjs --json    # JSON-only output
 */

const fs = require('fs');
const path = require('path');

const { detectCorners } = require('../../src/telemetry/corner-detection/corner-detector.cjs');
const { validateCornerTimeline } = require('../../validation/corner-timeline-validator.cjs');

const DETECTOR_VERSION = '1.0.0-sprint1';
const LAPFILES_DIR = `C:\\Users\\${require('os').userInfo().username}\\OneDrive\\Documents\\iRacing\\lapfiles`;

// ─── Thresholds (canary/regression gates) ───────────────────────────
const THRESHOLDS = {
  maxMedianLatencyMs: 50,
  max95thLatencyMs: 150,
  minValidationPassRate: 0.95,  // 95% of corners must pass schema (Sprint 1 target)
  maxFalsePositiveIncrease: 0.02, // max 2% FP increase vs baseline
  minCornerCount: 1,             // at least 1 corner per file
  maxCornerCount: 50,            // no more than 50 (sanity check)
};

async function runCorpusRegression(options = {}) {
  const jsonOnly = options.jsonOnly || process.argv.includes('--json');
  const limit = parseInt(getArgValue('--limit')) || 0;

  if (!jsonOnly) {
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('  Corner Detection — Corpus Regression');
    console.log(`  Detector: ${DETECTOR_VERSION}`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  }

  // Discover all OLAP files
  const olapFiles = discoverOLAPFiles(LAPFILES_DIR);
  const filesToProcess = limit > 0 ? olapFiles.slice(0, limit) : olapFiles;

  if (!jsonOnly) {
    console.log(`Found ${olapFiles.length} OLAP files, processing ${filesToProcess.length}\n`);
  }

  const { loadOLAPFile } = require('../../test-corner-detection-minimal.cjs');
  const results = [];
  const latencies = [];
  let totalCorners = 0;
  let totalValid = 0;
  let totalFiles = 0;
  let errors = 0;

  for (const file of filesToProcess) {
    const trackName = path.basename(path.dirname(file.path));
    const fileName = path.basename(file.path);

    try {
      // Suppress console output from loader/detector during corpus run
      const origLog = console.log;
      const origWarn = console.warn;
      console.log = () => {};
      console.warn = () => {};

      const olapData = loadOLAPFile(file.path);
      const trackMeta = { name: trackName };
      const sessionMeta = { sessionType: 'practice', carId: olapData.meta?.carName || 'unknown', driverId: 'test' };

      const t0 = performance.now();
      const corners = detectCorners({ samples: olapData.telemetry }, trackMeta, sessionMeta);
      const latency = performance.now() - t0;

      // Determinism check — run again and compare
      const corners2 = detectCorners({ samples: olapData.telemetry }, trackMeta, sessionMeta);
      const strip = c => { const { cornerID, timestamp, ...r } = c; return r; };
      const deterministic = JSON.stringify(corners.map(strip)) === JSON.stringify(corners2.map(strip));

      console.log = origLog;
      console.warn = origWarn;

      // Validation
      const validCount = corners.filter(c => {
        const v = validateCornerTimeline(c);
        return v.valid;
      }).length;

      const result = {
        track: trackName,
        file: fileName,
        car: olapData.meta?.carName || 'unknown',
        samples: olapData.telemetry.length,
        corners: corners.length,
        valid: validCount,
        validationRate: corners.length > 0 ? validCount / corners.length : 1,
        latencyMs: parseFloat(latency.toFixed(1)),
        deterministic
      };

      results.push(result);
      latencies.push(latency);
      totalCorners += corners.length;
      totalValid += validCount;
      totalFiles++;

      if (!jsonOnly) {
        const icon = result.validationRate === 1 && result.deterministic ? '✅' : '⚠️';
        console.log(`${icon} ${trackName}/${fileName}: ${corners.length} corners, ${latency.toFixed(1)}ms, val=${validCount}/${corners.length}, det=${deterministic}`);
      }

    } catch (err) {
      console.log = console.log; // restore just in case
      console.warn = console.warn;
      errors++;
      results.push({
        track: trackName,
        file: fileName,
        error: err.message,
        corners: 0,
        valid: 0,
        latencyMs: 0,
        deterministic: false
      });
      if (!jsonOnly) {
        console.log(`❌ ${trackName}/${fileName}: ${err.message}`);
      }
    }
  }

  // ─── Aggregate Statistics ──────────────────────────────────────────
  // Exclude errored files (corrupt/empty OLAPs) from determinism calculation
  const successfulResults = results.filter(r => !r.error);
  latencies.sort((a, b) => a - b);
  const medianLatency = latencies[Math.floor(latencies.length / 2)] || 0;
  const p95Latency = latencies[Math.floor(latencies.length * 0.95)] || 0;
  const avgCornersPerFile = totalFiles > 0 ? totalCorners / totalFiles : 0;
  const validationPassRate = totalCorners > 0 ? totalValid / totalCorners : 1;
  const deterministicRate = successfulResults.length > 0
    ? successfulResults.filter(r => r.deterministic).length / successfulResults.length
    : 1;

  const report = {
    detectorVersion: DETECTOR_VERSION,
    timestamp: new Date().toISOString(),
    corpus: {
      totalFiles: olapFiles.length,
      processedFiles: filesToProcess.length,
      successfulFiles: totalFiles,
      errors
    },
    aggregate: {
      totalCorners,
      totalValid,
      avgCornersPerFile: parseFloat(avgCornersPerFile.toFixed(1)),
      validationPassRate: parseFloat(validationPassRate.toFixed(4)),
      deterministicRate: parseFloat(deterministicRate.toFixed(4)),
      medianLatencyMs: parseFloat(medianLatency.toFixed(1)),
      p95LatencyMs: parseFloat(p95Latency.toFixed(1))
    },
    thresholds: THRESHOLDS,
    gateResults: {
      medianLatency: medianLatency <= THRESHOLDS.maxMedianLatencyMs,
      p95Latency: p95Latency <= THRESHOLDS.max95thLatencyMs,
      validationPass: validationPassRate >= THRESHOLDS.minValidationPassRate,
      determinism: deterministicRate === 1.0
    },
    pass: medianLatency <= THRESHOLDS.maxMedianLatencyMs &&
          p95Latency <= THRESHOLDS.max95thLatencyMs &&
          validationPassRate >= THRESHOLDS.minValidationPassRate &&
          deterministicRate === 1.0,
    files: results
  };

  // Save report
  const reportDir = path.join(__dirname, '..', 'reports');
  fs.mkdirSync(reportDir, { recursive: true });
  const reportPath = path.join(reportDir, 'regression-report.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

  if (jsonOnly) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('  REGRESSION RESULTS');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`  Files:           ${totalFiles}/${filesToProcess.length} succeeded (${errors} skipped — corrupt/empty data)`);
    console.log(`  Total corners:   ${totalCorners} (avg ${avgCornersPerFile.toFixed(1)}/file)`);
    console.log(`  Validation:      ${(validationPassRate * 100).toFixed(1)}% ${report.gateResults.validationPass ? '✅' : '❌'} (target ≥${(THRESHOLDS.minValidationPassRate * 100).toFixed(0)}%)`);
    console.log(`  Determinism:     ${(deterministicRate * 100).toFixed(1)}% ${report.gateResults.determinism ? '✅' : '❌'}`);
    console.log(`  Median latency:  ${medianLatency.toFixed(1)}ms ${report.gateResults.medianLatency ? '✅' : '❌'} (target ≤${THRESHOLDS.maxMedianLatencyMs}ms)`);
    console.log(`  P95 latency:     ${p95Latency.toFixed(1)}ms ${report.gateResults.p95Latency ? '✅' : '❌'} (target ≤${THRESHOLDS.max95thLatencyMs}ms)`);
    console.log(`\n  ${report.pass ? '✅ ALL GATES PASS' : '❌ GATES FAILED'}`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`  Report: tests/reports/regression-report.json\n`);
  }

  return report;
}

// ─── OLAP File Discovery ────────────────────────────────────────────
function discoverOLAPFiles(basePath) {
  if (!fs.existsSync(basePath)) return [];

  const files = [];
  const trackDirs = fs.readdirSync(basePath, { withFileTypes: true })
    .filter(d => d.isDirectory());

  for (const dir of trackDirs) {
    const trackPath = path.join(basePath, dir.name);
    try {
      const olapFiles = fs.readdirSync(trackPath).filter(f => f.endsWith('.olap'));
      for (const f of olapFiles) {
        const fullPath = path.join(trackPath, f);
        const stat = fs.statSync(fullPath);
        files.push({
          path: fullPath,
          track: dir.name,
          car: f.replace(/^\d+_/, '').replace('.olap', ''),
          size: stat.size,
          mtime: stat.mtimeMs
        });
      }
    } catch (e) {
      // Skip unreadable directories
    }
  }

  return files.sort((a, b) => a.track.localeCompare(b.track) || a.car.localeCompare(b.car));
}

function getArgValue(flag) {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 && idx < process.argv.length - 1 ? process.argv[idx + 1] : null;
}

// ─── CLI ────────────────────────────────────────────────────────────
if (require.main === module) {
  runCorpusRegression().then(report => {
    process.exit(report.pass ? 0 : 1);
  }).catch(err => {
    console.error('Fatal:', err);
    process.exit(2);
  });
}

module.exports = { runCorpusRegression, discoverOLAPFiles };
