#!/usr/bin/env node
/**
 * F1 Baseline Test — Corner Detection Accuracy
 * =============================================
 * Compares detector output against labeled ground truth baselines.
 * Prints precision, recall, F1 score, and per-corner match details.
 *
 * Usage:
 *   node tests/corner-detection/f1-baseline-test.cjs                   # run all baselines
 *   node tests/corner-detection/f1-baseline-test.cjs --track "virginia" # single track
 *   node tests/corner-detection/f1-baseline-test.cjs --verbose          # detailed output
 */

const fs = require('fs');
const path = require('path');

const { detectCorners } = require('../../src/telemetry/corner-detection/corner-detector.cjs');

const FIXTURES_DIR = path.join(__dirname, '..', 'fixtures');
const DETECTOR_VERSION = '1.0.0-sprint1';

// ─── Configuration ──────────────────────────────────────────────────
const DEFAULT_MATCH_TOLERANCE_KM = 0.25; // 250m — generous for OLAP ~48m spacing
const F1_TARGET = 0.92;
const PRECISION_TARGET = 0.90;
const RECALL_TARGET = 0.85;

// ─── Main ───────────────────────────────────────────────────────────
async function runF1Test(options = {}) {
  const verbose = options.verbose || process.argv.includes('--verbose');
  const trackFilter = options.track || getArgValue('--track');

  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('  Corner Detection — F1 Baseline Test');
  console.log(`  Detector: ${DETECTOR_VERSION}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  // Load all baselines
  const baselineFiles = fs.readdirSync(FIXTURES_DIR)
    .filter(f => f.endsWith('-baseline.json'));

  if (baselineFiles.length === 0) {
    console.error('No baseline files found in', FIXTURES_DIR);
    process.exit(1);
  }

  const results = [];

  for (const file of baselineFiles) {
    const baseline = JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, file), 'utf8'));

    if (trackFilter && !baseline.track.toLowerCase().includes(trackFilter.toLowerCase())) {
      continue;
    }

    console.log(`\n▸ Track: ${baseline.track}`);

    // Find the OLAP file for this track
    const olapFile = findOLAPForTrack(baseline.track);
    if (!olapFile) {
      console.warn(`  ⚠ No OLAP file found for "${baseline.track}" — skipping`);
      results.push({ track: baseline.track, skipped: true, reason: 'no OLAP file' });
      continue;
    }

    console.log(`  OLAP: ${path.basename(olapFile)}`);

    try {
      // Load OLAP and run detection
      const { loadOLAPFile } = require('../../test-corner-detection-minimal.cjs');
      const olapData = loadOLAPFile(olapFile);

      const trackMeta = { name: baseline.track };
      const sessionMeta = { sessionType: 'practice', carId: olapData.meta?.carName || 'unknown', driverId: 'test' };

      const startMs = performance.now();
      const detected = detectCorners({ samples: olapData.telemetry }, trackMeta, sessionMeta);
      const latencyMs = performance.now() - startMs;

      // Match detected corners to ground truth
      const tolerance = baseline.matchToleranceKm || DEFAULT_MATCH_TOLERANCE_KM;
      const matchResult = matchCorners(detected, baseline.corners, tolerance);

      // Check false positive zones
      const fpInZones = checkFalsePositiveZones(detected, baseline.falsePositiveZones || []);

      // Calculate metrics
      const tp = matchResult.truePositives;
      const fp = matchResult.falsePositives + fpInZones.length;
      const fn = matchResult.falseNegatives;
      const precision = tp / (tp + fp) || 0;
      const recall = tp / (tp + fn) || 0;
      const f1 = 2 * precision * recall / (precision + recall) || 0;

      const trackResult = {
        track: baseline.track,
        detected: detected.length,
        groundTruth: baseline.corners.length,
        truePositives: tp,
        falsePositives: fp,
        falseNegatives: fn,
        fpInExclusionZones: fpInZones.length,
        precision: parseFloat(precision.toFixed(4)),
        recall: parseFloat(recall.toFixed(4)),
        f1: parseFloat(f1.toFixed(4)),
        latencyMs: parseFloat(latencyMs.toFixed(1)),
        passF1: f1 >= F1_TARGET,
        passPrecision: precision >= PRECISION_TARGET,
        passRecall: recall >= RECALL_TARGET,
        matches: matchResult.matches
      };

      results.push(trackResult);

      // Print summary
      const f1Icon = trackResult.passF1 ? '✅' : '❌';
      console.log(`  Detected: ${detected.length} | Ground truth: ${baseline.corners.length}`);
      console.log(`  TP=${tp} FP=${fp} FN=${fn}`);
      console.log(`  ${f1Icon} F1=${f1.toFixed(3)} (target ≥${F1_TARGET}) | P=${precision.toFixed(3)} R=${recall.toFixed(3)}`);
      console.log(`  Latency: ${latencyMs.toFixed(1)}ms`);

      if (verbose) {
        console.log('\n  Match details:');
        for (const m of matchResult.matches) {
          console.log(`    ${m.matched ? '✓' : '✗'} GT[${m.gtLabel}] @ ${m.gtPos.toFixed(2)}km ↔ Det[${m.detCorner || '-'}] @ ${m.detPos ? m.detPos.toFixed(2) : '-'}km (dist: ${m.distance ? m.distance.toFixed(3) : '-'}km)`);
        }
        if (matchResult.unmatchedDetected.length > 0) {
          console.log('  Unmatched detections (false positives):');
          for (const d of matchResult.unmatchedDetected) {
            console.log(`    FP: Corner ${d.cornerNumber} @ ${d.midPos.toFixed(2)}km`);
          }
        }
      }

    } catch (err) {
      console.error(`  ❌ Error: ${err.message}`);
      results.push({ track: baseline.track, skipped: true, reason: err.message });
    }
  }

  // ─── Aggregate Summary ──────────────────────────────────────────
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('  AGGREGATE RESULTS');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  const scored = results.filter(r => !r.skipped);
  if (scored.length === 0) {
    console.log('  No tracks scored — check baselines and OLAP files.');
    process.exit(1);
  }

  const totals = scored.reduce((acc, r) => ({
    tp: acc.tp + r.truePositives,
    fp: acc.fp + r.falsePositives,
    fn: acc.fn + r.falseNegatives,
    latency: acc.latency + r.latencyMs
  }), { tp: 0, fp: 0, fn: 0, latency: 0 });

  const aggPrecision = totals.tp / (totals.tp + totals.fp) || 0;
  const aggRecall = totals.tp / (totals.tp + totals.fn) || 0;
  const aggF1 = 2 * aggPrecision * aggRecall / (aggPrecision + aggRecall) || 0;
  const avgLatency = totals.latency / scored.length;

  console.log(`  Tracks tested:  ${scored.length}`);
  console.log(`  Aggregate TP:   ${totals.tp}  FP: ${totals.fp}  FN: ${totals.fn}`);
  console.log(`  Precision:      ${aggPrecision.toFixed(3)} ${aggPrecision >= PRECISION_TARGET ? '✅' : '❌'} (target ≥${PRECISION_TARGET})`);
  console.log(`  Recall:         ${aggRecall.toFixed(3)} ${aggRecall >= RECALL_TARGET ? '✅' : '❌'} (target ≥${RECALL_TARGET})`);
  console.log(`  F1 Score:       ${aggF1.toFixed(3)} ${aggF1 >= F1_TARGET ? '✅' : '❌'} (target ≥${F1_TARGET})`);
  console.log(`  Avg Latency:    ${avgLatency.toFixed(1)}ms`);

  // Emit JSON for CI consumption
  const report = {
    detectorVersion: DETECTOR_VERSION,
    timestamp: new Date().toISOString(),
    tracksScored: scored.length,
    aggregate: {
      tp: totals.tp, fp: totals.fp, fn: totals.fn,
      precision: parseFloat(aggPrecision.toFixed(4)),
      recall: parseFloat(aggRecall.toFixed(4)),
      f1: parseFloat(aggF1.toFixed(4)),
      avgLatencyMs: parseFloat(avgLatency.toFixed(1))
    },
    targets: { f1: F1_TARGET, precision: PRECISION_TARGET, recall: RECALL_TARGET },
    pass: aggF1 >= F1_TARGET && aggPrecision >= PRECISION_TARGET && aggRecall >= RECALL_TARGET,
    tracks: scored
  };

  const reportPath = path.join(__dirname, '..', 'reports', 'f1-report.json');
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(`\n  Report saved: tests/reports/f1-report.json`);

  const exitCode = report.pass ? 0 : 1;
  console.log(`\n  ${report.pass ? '✅ ALL TARGETS MET' : '❌ TARGETS NOT MET'}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  return report;
}

// ─── Corner Matching ────────────────────────────────────────────────

/**
 * Match detected corners to ground truth using greedy nearest-neighbor
 * within tolerance. Each ground truth corner matched to nearest unmatched
 * detection.
 */
function matchCorners(detected, groundTruth, toleranceKm) {
  // Calculate midpoint position for each detected corner
  const detWithPos = detected.map((d, i) => {
    const phases = d.phases || {};
    const startPos = phases.approach?.startTrackPos || d.telemetry?.trackPosition?.[0] || 0;
    const endPos = phases.departure?.endTrackPos || d.telemetry?.trackPosition?.slice(-1)[0] || startPos;
    return { ...d, midPos: (startPos + endPos) / 2, index: i };
  });

  const usedDetections = new Set();
  const matches = [];
  let truePositives = 0;
  let falseNegatives = 0;

  // For each ground truth corner, find nearest unmatched detection
  for (const gt of groundTruth) {
    const gtMidPos = (gt.startPosKm + gt.endPosKm) / 2;

    let bestDist = Infinity;
    let bestDet = null;

    for (const det of detWithPos) {
      if (usedDetections.has(det.index)) continue;
      const dist = Math.abs(det.midPos - gtMidPos);
      if (dist < bestDist) {
        bestDist = dist;
        bestDet = det;
      }
    }

    if (bestDet && bestDist <= toleranceKm) {
      usedDetections.add(bestDet.index);
      truePositives++;
      matches.push({
        matched: true,
        gtLabel: gt.id || gt.label,
        gtPos: gtMidPos,
        detCorner: bestDet.cornerNumber,
        detPos: bestDet.midPos,
        distance: bestDist
      });
    } else {
      falseNegatives++;
      matches.push({
        matched: false,
        gtLabel: gt.id || gt.label,
        gtPos: gtMidPos,
        detCorner: null,
        detPos: null,
        distance: null
      });
    }
  }

  // Remaining unmatched detections are false positives
  const unmatchedDetected = detWithPos.filter(d => !usedDetections.has(d.index));
  const falsePositives = unmatchedDetected.length;

  return { truePositives, falsePositives, falseNegatives, matches, unmatchedDetected };
}

/**
 * Check if any detected corners fall within known false-positive zones.
 */
function checkFalsePositiveZones(detected, fpZones) {
  if (!fpZones || fpZones.length === 0) return [];

  const flagged = [];
  for (const det of detected) {
    const startPos = det.phases?.approach?.startTrackPos || 0;
    const endPos = det.phases?.departure?.endTrackPos || startPos;
    const midPos = (startPos + endPos) / 2;

    for (const zone of fpZones) {
      if (midPos >= zone.startPosKm && midPos <= zone.endPosKm) {
        flagged.push({ corner: det.cornerNumber, midPos, zone: zone.notes });
      }
    }
  }
  return flagged;
}

// ─── Helpers ────────────────────────────────────────────────────────

function findOLAPForTrack(trackName) {
  const userName = require('os').userInfo().username;
  const basePath = `C:\\Users\\${userName}\\OneDrive\\Documents\\iRacing\\lapfiles`;

  // Normalize track name for directory matching
  const candidates = [
    trackName,
    trackName.toLowerCase().replace(/\s+/g, ' ')
  ];

  for (const name of candidates) {
    const trackDir = path.join(basePath, name);
    if (fs.existsSync(trackDir)) {
      const files = fs.readdirSync(trackDir).filter(f => f.endsWith('.olap'));
      if (files.length > 0) {
        // Prefer most recently modified
        const sorted = files
          .map(f => ({ name: f, mtime: fs.statSync(path.join(trackDir, f)).mtimeMs }))
          .sort((a, b) => b.mtime - a.mtime);
        return path.join(trackDir, sorted[0].name);
      }
    }
  }
  return null;
}

function getArgValue(flag) {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 && idx < process.argv.length - 1 ? process.argv[idx + 1] : null;
}

// ─── CLI Entrypoint ─────────────────────────────────────────────────
if (require.main === module) {
  runF1Test().then(report => {
    process.exit(report.pass ? 0 : 1);
  }).catch(err => {
    console.error('Fatal:', err);
    process.exit(2);
  });
}

module.exports = { runF1Test, matchCorners, checkFalsePositiveZones };
