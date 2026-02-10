#!/usr/bin/env node
/**
 * Sprint 1 Quick Start Validation Script
 * ======================================
 * Validates that all Sprint 1 components are ready for execution.
 * Run this first to identify any missing dependencies or setup issues.
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const RESET = '\x1b[0m';
const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const YELLOW = '\x1b[33m';
const BLUE = '\x1b[34m';

function log(color, message) {
  console.log(`${color}${message}${RESET}`);
}

function checkFile(filePath, description) {
  if (fs.existsSync(filePath)) {
    log(GREEN, `✅ ${description}: ${filePath}`);
    return true;
  } else {
    log(RED, `❌ ${description}: ${filePath} - MISSING`);
    return false;
  }
}

function checkDirectory(dirPath, description) {
  if (fs.existsSync(dirPath) && fs.statSync(dirPath).isDirectory()) {
    log(GREEN, `✅ ${description}: ${dirPath}`);
    return true;
  } else {
    log(RED, `❌ ${description}: ${dirPath} - MISSING`);
    return false;
  }
}

function runTest(command, description) {
  try {
    log(BLUE, `🔍 ${description}...`);
    execSync(command, { stdio: 'pipe', timeout: 30000 });
    log(GREEN, `✅ ${description} - PASSED`);
    return true;
  } catch (error) {
    log(RED, `❌ ${description} - FAILED`);
    log(YELLOW, `   Error: ${error.message.split('\\n')[0]}`);
    return false;
  }
}

async function validateSprintReadiness() {
  console.log('🚀 DDRE Corner Detection - Sprint 1 Readiness Check');
  console.log('===================================================\\n');

  let allPassed = true;
  const results = {
    coreFiles: 0,
    testFramework: 0,
    ciSetup: 0,
    executionTests: 0
  };

  // === CORE FILES VALIDATION ===
  log(BLUE, '📁 Core Implementation Files');
  let coreFilesChecks = 0;
  let coreFilesPassed = 0;

  const coreFiles = [
    ['src/telemetry/corner-detection/corner-detector.cjs', 'Main corner detector'],
    ['src/telemetry/corner-detection/corner-detection-core.cjs', 'Reference implementations'],
    ['src/telemetry/corner-detection/signal-processing.cjs', 'Signal processing utilities'],
    ['test-corner-detection-minimal.cjs', 'Test harness'],
    ['tests/corner-detection/unit-tests.test.js', 'Unit test suite']
  ];

  coreFiles.forEach(([filePath, desc]) => {
    coreFilesChecks++;
    if (checkFile(filePath, desc)) coreFilesPassed++;
  });

  results.coreFiles = coreFilesPassed / coreFilesChecks;

  // === DOCUMENTATION & CONFIG VALIDATION ===
  log(BLUE, '\\n📋 Documentation & Configuration');
  const configFiles = [
    ['docs/Corner_Detection_Implementation_Ready.md', 'Implementation guide'],
    ['docs/Corner_Detection_Canary_Checklist.md', 'Canary deployment checklist'],
    ['config/corner-detection-tuning.json', 'Tuning configuration'],
    ['docs/corner-detection-tuning-schema.json', 'Tuning schema']
  ];

  configFiles.forEach(([filePath, desc]) => {
    checkFile(filePath, desc);
  });

  // === CI/CD VALIDATION ===
  log(BLUE, '\\n🔄 CI/CD Setup');
  let ciChecks = 0;
  let ciPassed = 0;

  const ciFiles = [
    ['.github/workflows/corner-detection-ci.yml', 'GitHub Actions workflow'],
    ['eslint.config.js', 'ESLint configuration']
  ];

  ciFiles.forEach(([filePath, desc]) => {
    ciChecks++;
    if (checkFile(filePath, desc)) ciPassed++;
  });

  results.ciSetup = ciPassed / ciChecks;

  // === PACKAGE.JSON VALIDATION ===
  log(BLUE, '\\n📦 Package Configuration');
  try {
    const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    const scripts = packageJson.scripts || {};
    
    const expectedScripts = [
      'test:corner-detection',
      'test:corner-unit', 
      'test:corner-perf'
    ];
    
    expectedScripts.forEach(script => {
      if (scripts[script]) {
        log(GREEN, `✅ NPM script: ${script}`);
      } else {
        log(RED, `❌ NPM script missing: ${script}`);
        allPassed = false;
      }
    });
    
  } catch (error) {
    log(RED, `❌ Failed to parse package.json: ${error.message}`);
    allPassed = false;
  }

  // === EXECUTION TESTS ===
  log(BLUE, '\\n🧪 Execution Tests');
  let execChecks = 0;
  let execPassed = 0;
  
  const executionTests = [
    ['node -c test-corner-detection-minimal.cjs', 'Test harness syntax'],
    ['node -c tests/corner-detection/unit-tests.test.js', 'Unit tests syntax'],
    ['node -c src/telemetry/corner-detection/corner-detector.cjs', 'Main detector syntax']
  ];

  for (const [command, desc] of executionTests) {
    execChecks++;
    if (runTest(command, desc)) execPassed++;
  }

  results.executionTests = execPassed / execChecks;

  // === OLAP FILE DETECTION ===
  log(BLUE, '\\n📊 iRacing OLAP Test Data');
  
  const os = require('os');
  const userName = os.userInfo().username;
  const iRacingPath = `C:\\\\Users\\\\${userName}\\\\OneDrive\\\\Documents\\\\iRacing\\\\lapfiles`;
  
  let olapFound = false;
  let totalOlapFiles = 0;
  
  if (fs.existsSync(iRacingPath)) {
    try {
      const trackDirs = fs.readdirSync(iRacingPath, { withFileTypes: true })
        .filter(dirent => dirent.isDirectory())
        .map(dirent => dirent.name);
      
      log(GREEN, `✅ Found iRacing lapfiles directory: ${trackDirs.length} track folders`);
      
      // Count OLAP files across all track directories
      for (const trackDir of trackDirs.slice(0, 5)) { // Check first 5 tracks
        const trackPath = path.join(iRacingPath, trackDir);
        try {
          const files = fs.readdirSync(trackPath);
          const olapFiles = files.filter(f => f.endsWith('.olap'));
          if (olapFiles.length > 0) {
            totalOlapFiles += olapFiles.length;
            olapFound = true;
            if (trackDirs.indexOf(trackDir) < 3) {
              log(GREEN, `   ${trackDir}: ${olapFiles.length} OLAP files`);
            }
          }
        } catch (e) {
          // Skip unreadable directories
        }
      }
      
      if (olapFound) {
        log(GREEN, `✅ Found ${totalOlapFiles}+ OLAP files across track directories`);
      } else {
        log(YELLOW, `⚠️  No OLAP files found in track directories (may need to run some laps)`);
      }
      
    } catch (e) {
      log(RED, `❌ Error reading iRacing lapfiles: ${e.message}`);
    }
  } else {
    log(YELLOW, `⚠️  iRacing lapfiles directory not found: ${iRacingPath}`);
    log(YELLOW, `   Expected path: C:\\\\Users\\\\[username]\\\\OneDrive\\\\Documents\\\\iRacing\\\\lapfiles`);
  }

  if (!olapFound) {
    log(YELLOW, `⚠️  No OLAP test files found (will use mock data)`);
  }

  // === FINAL RESULTS ===
  console.log('\\n' + '='.repeat(60));
  log(BLUE, '📊 Sprint 1 Readiness Summary');
  console.log('='.repeat(60));

  const overallScore = (results.coreFiles + results.ciSetup + results.executionTests) / 3;

  console.log(`Core Files:        ${(results.coreFiles * 100).toFixed(0)}% ${results.coreFiles === 1 ? '✅' : '⚠️'}`);
  console.log(`CI/CD Setup:       ${(results.ciSetup * 100).toFixed(0)}% ${results.ciSetup === 1 ? '✅' : '⚠️'}`);
  console.log(`Execution Tests:   ${(results.executionTests * 100).toFixed(0)}% ${results.executionTests === 1 ? '✅' : '⚠️'}`);
  console.log(`Overall Readiness: ${(overallScore * 100).toFixed(0)}%`);

  const readinessLevel = overallScore >= 0.9 ? 'EXCELLENT' : 
                        overallScore >= 0.7 ? 'GOOD' : 
                        overallScore >= 0.5 ? 'NEEDS_WORK' : 'NOT_READY';

  const levelColors = {
    'EXCELLENT': GREEN,
    'GOOD': GREEN, 
    'NEEDS_WORK': YELLOW,
    'NOT_READY': RED
  };

  log(levelColors[readinessLevel], `\\n🎯 Status: ${readinessLevel}`);

  // === IMMEDIATE NEXT STEPS ===
  console.log('\\n' + '='.repeat(60));
  log(BLUE, '🚀 Immediate Next Steps');
  console.log('='.repeat(60));

  if (readinessLevel === 'EXCELLENT' || readinessLevel === 'GOOD') {
    console.log('1. npm run test:corner-detection    # Run the test harness');
    console.log('2. npm run test:corner-unit         # Run unit tests');  
    console.log('3. Test with iRacing data:');
    console.log('   npm run test:corner-iracing       # Auto-find OLAP files');
    console.log('4. Monitor CI pipeline for any regressions');
    console.log('5. Begin tuning thresholds based on real data');
  } else {
    console.log('1. Fix missing core files (see errors above)');
    console.log('2. Resolve syntax errors in implementation');
    console.log('3. Re-run this readiness check');
    console.log('4. Once ready, proceed with testing');
  }

  console.log('\\n📖 See docs/Corner_Detection_Implementation_Ready.md for detailed guide');
  console.log('\\n' + '='.repeat(60));

  if (readinessLevel === 'NOT_READY') {
    process.exit(1);
  }
}

// Run validation
validateSprintReadiness().catch(error => {
  log(RED, `❌ Validation failed: ${error.message}`);
  process.exit(1);
});