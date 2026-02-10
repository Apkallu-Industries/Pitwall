# Corner Detection Test Plan - Sprint 1

***Validation Strategy for Corner Detection Engine***

---

## 🎯 Quality Targets

- **Corner Detection F1 Score**: ≥ 0.92 vs hand-labeled baseline
- **False Corner Rate**: ≤ 5% (corners detected where none exist)
- **Missed Corner Rate**: ≤ 8% (real corners not detected)  
- **Phase Boundary Accuracy**: ≥ 85% within ±2 samples of ground truth
- **Contract Validation**: 100% of outputs pass schema validation

---

## 👤 **Team Assignment: Solo Developer Mode**

**Engineering Team**: You  
**QA Team**: Also you  
**DevOps Team**: Still you  
**Product Owner**: Surprisingly, you again  

*** "I am the entire engineering department, and I approve this sprint plan!"**

### 📅 ***Solo Sprint Schedule (7-10 days)***

```text
Day 1-3: Core Detection Algorithm    [You as "Core Dev"]
Day 4:    Signal Processing Utils     [You as "Signal Dev"]  
Day 5:    Contract Validation         [You as "Integration Dev"]
Day 6:    Unit & Integration Tests    [You as "QA"]
Day 7:    Performance & Optimization  [You as "DevOps"]
Day 8-10: Polish & Edge Cases        [You as "Senior Engineer"]
```

**Daily Standup**: Coffee with yourself ☕  
**Code Reviews**: Rubber duck on desk 🦆  
**Sprint Retrospective**: Mirror in bathroom 🪞  

---

## 🧪 Test Dataset Selection

### Primary Test Tracks (Sprint 1)

Selected for diverse corner characteristics and known ground truth:

```javascript
const SPRINT_1_TEST_TRACKS = [
  {
    name: 'Monza',
    file: 'monza_t1_chicane.olap',
    corners: 4,
    types: ['chicane', 'medium_speed', 'high_speed'],
    difficulty: 'medium',
    notes: 'T1 chicane tests merge logic, Parabolica tests long sweeper'
  },
  {
    name: 'Spa',
    file: 'spa_francorchamps.olap', 
    corners: 6,
    types: ['hairpin', 'high_speed', 'sweeper', 'complex'],
    difficulty: 'high',
    notes: 'Eau Rouge complex, Bus Stop chicane, La Source hairpin'
  },
  {
    name: 'Silverstone',
    file: 'silverstone_gp.olap',
    corners: 8,
    types: ['medium_speed', 'sweeper', 'tight'],
    difficulty: 'medium',
    notes: 'Varied corner types, good baseline track'
  },
  {
    name: 'Nordschleife',
    file: 'nurburgring_nord.olap',
    corners: 15,
    types: ['all_types'],
    difficulty: 'extreme',
    notes: 'Ultimate test - every corner type, elevation, blind corners'
  }
];
```

### Secondary Test Cases

```javascript
const EDGE_CASE_TESTS = [
  {
    case: 'very_slow_corner',
    file: 'monaco_hairpin.olap',
    challenge: 'Low speed, tight radius, gear changes'
  },
  {
    case: 'high_speed_sweeper', 
    file: 'indianapolis_t1.olap',
    challenge: 'Minimal speed loss, banking, oval characteristics'
  },
  {
    case: 'chicane_complex',
    file: 'montreal_chicane.olap',
    challenge: 'Multiple direction changes, merge/split logic'
  },
  {
    case: 'elevation_change',
    file: 'laguna_seca_corkscrew.olap',
    challenge: 'Blind corner, severe elevation, unusual geometry'
  }
];
```

---

## 🔍 Test Implementation Framework

### Unit Tests (`tests/corner-detection/unit/`)

```javascript
// test-corner-detection-basic.cjs
describe('Corner Detection - Basic Functionality', () => {
  test('detectCorners returns valid CornerTimeline array', () => {
    const telemetry = loadTestTelemetry('monza_simple.json');
    const trackMeta = { trackID: 'monza', name: 'Monza' };
    const sessionMeta = buildTestSessionMeta();
    
    const corners = detectCorners(telemetry, trackMeta, sessionMeta);
    
    expect(corners).toBeInstanceOf(Array);
    expect(corners.length).toBeGreaterThan(0);
    corners.forEach(corner => {
      expect(corner).toMatchSchema(CORNER_TIMELINE_SCHEMA);
    });
  });
  
  test('preprocessTelemetry filters garbage data', () => {
    const rawTelemetry = loadRawOLAP('monza_with_garbage.olap');
    const cleaned = preprocessTelemetry(rawTelemetry);
    
    // Should remove astronomical values and NaNs
    cleaned.trackPosition.forEach(pos => {
      expect(Math.abs(pos)).toBeLessThan(1000);
      expect(pos).not.toBeNaN();
    });
  });
  
  test('phase detection produces valid sequence', () => {
    const telemetry = loadTestTelemetry('spa_eau_rouge.json');
    const corner = detectSingleCorner(telemetry);
    
    expect(corner.phases.approach.startTime).toBeLessThan(corner.phases.braking.startTime);
    expect(corner.phases.braking.startTime).toBeLessThan(corner.phases.turnIn.startTime); 
    expect(corner.phases.turnIn.startTime).toBeLessThan(corner.phases.apex.startTime);
    expect(corner.phases.apex.startTime).toBeLessThan(corner.phases.exit.startTime);
    expect(corner.phases.exit.startTime).toBeLessThan(corner.phases.departure.startTime);
  });
});
```

### Integration Tests (`tests/corner-detection/integration/`)

```javascript
// test-full-lap-detection.cjs
describe('Corner Detection - Full Lap Integration', () => {
  test('Monza lap produces expected corner count', () => {
    const olapData = loadOLAP('monza_lap1_clean.olap');
    const corners = detectCorners(olapData.telemetry, MONZA_META, olapData.sessionMeta);
    
    expect(corners).toHaveLength(11); // Known corner count for Monza
    
    // Validate specific corners exist
    const ascari = corners.find(c => c.cornerNumber === 8);
    expect(ascari).toBeDefined();
    expect(ascari.archetype.primary).toBe('late_apex'); // Known Ascari characteristic
  });
  
  test('Nordschleife detection handles complex topology', () => {
    const olapData = loadOLAP('nurburgring_nord_full.olap');
    const corners = detectCorners(olapData.telemetry, NORDSCHLEIFE_META, olapData.sessionMeta);
    
    expect(corners.length).toBeGreaterThan(100); // Many corners
    expect(corners.length).toBeLessThan(200); // But not too many (avoid over-segmentation)
    
    // Should detect famous corners
    const karussel = corners.find(c => 
      c.phases.apex.startTrackPos > 15.0 && c.phases.apex.startTrackPos < 16.0
    );
    expect(karussel).toBeDefined();
  });
});
```

### Performance Tests (`tests/corner-detection/performance/`)

```javascript
// test-detection-performance.cjs  
describe('Corner Detection - Performance', () => {
  test('detection completes within latency budget', () => {
    const largeTelemetry = generateLargeTelemetryDataset(10000); // 10k samples
    
    const startTime = performance.now();
    const corners = detectCorners(largeTelemetry, TEST_TRACK_META, TEST_SESSION_META);
    const endTime = performance.now();
    
    const processingTime = endTime - startTime;
    expect(processingTime).toBeLessThan(150); // 150ms budget for live processing
  });
  
  test('memory usage stays within bounds', () => {
    const initialMemory = process.memoryUsage().heapUsed;
    
    for (let i = 0; i < 100; i++) {
      const telemetry = generateTestTelemetry();
      detectCorners(telemetry, TEST_TRACK_META, TEST_SESSION_META);
    }
    
    const finalMemory = process.memoryUsage().heapUsed;
    const memoryGrowth = finalMemory - initialMemory;
    expect(memoryGrowth).toBeLessThan(50 * 1024 * 1024); // 50MB max growth
  });
});
```

---

## 📊 Validation Harness

### Ground Truth Generation

```javascript
// Manual labeling tool for creating test baselines
class GroundTruthLabeler {
  constructor(olapFile) {
    this.telemetry = loadOLAP(olapFile);
    this.labels = [];
  }
  
  labelCorner(startPos, endPos, type, phases) {
    this.labels.push({
      startTrackPos: startPos,
      endTrackPos: endPos,
      cornerType: type,
      phases: {
        braking: phases.braking,
        apex: phases.apex,
        exit: phases.exit
      }
    });
  }
  
  exportBaseline() {
    return {
      file: this.file,
      corners: this.labels,
      labeledBy: 'human',
      timestamp: Date.now()
    };
  }
}
```

### Automated Validation Pipeline

```javascript
// validation-pipeline.cjs
class ValidationPipeline {
  constructor() {
    this.testCases = loadAllTestCases();
    this.baselines = loadGroundTruthBaselines();
  }
  
  async runFullValidation() {
    const results = {
      totalTests: 0,
      passed: 0,
      failed: 0,
      f1Score: 0,
      falsePositiveRate: 0,
      falseNegativeRate: 0,
      details: []
    };
    
    for (const testCase of this.testCases) {
      const result = await this.validateTestCase(testCase);
      results.details.push(result);
      results.totalTests++;
      
      if (result.passed) results.passed++;
      else results.failed++;
    }
    
    results.f1Score = this.calculateF1Score(results.details);
    return results;
  }
  
  async validateTestCase(testCase) {
    const detected = detectCorners(testCase.telemetry, testCase.trackMeta, testCase.sessionMeta);
    const groundTruth = this.baselines[testCase.name];
    
    return this.compareDetectedvsGroundTruth(detected, groundTruth);
  }
}
```

---

## ⚡ Quick Validation Commands

### Run Basic Validation

```bash
# Run core unit tests
npm test -- tests/corner-detection/unit/

# Run integration tests  
npm test -- tests/corner-detection/integration/

# Run full validation pipeline
node tests/corner-detection/run-validation.cjs

# Generate test report
node tests/corner-detection/generate-report.cjs
```

### Validate Single OLAP File

```bash
# Test against specific OLAP file
node src/telemetry/corner-detection/validate-single.cjs path/to/file.olap

# Output corner timeline JSON
node src/telemetry/corner-detection/export-timelines.cjs path/to/file.olap > output.json
```

---

## 📈 Success Metrics Dashboard

### Sprint 1 Acceptance Criteria Checklist

- [ ] **F1 Score ≥ 0.92** - Corner detection accuracy vs baseline
- [ ] **100% Schema Compliance** - All outputs validate against Corner Timeline Contract
- [ ] **Performance Target** - Detection completes in <150ms for typical lap
- [ ] **Memory Efficiency** - No memory leaks over 1000 iterations
- [ ] **Phase Accuracy** - 85% of phase boundaries within ±2 samples
- [ ] **Edge Case Handling** - Chicanes, sweepers, tight corners all detected correctly
- [ ] **Production Ready** - API can be called from both OLAP and live telemetry paths

### Continuous Validation

```javascript
// Set up automated testing on every commit
const VALIDATION_SCHEDULE = {
  onCommit: ['unit', 'basic-integration'],
  daily: ['full-validation', 'performance'],
  weekly: ['extended-dataset', 'regression']
};
```

---

## 🚀 Next Sprint Handoff

Upon Sprint 1 completion, handoff to Sprint 2 (Telemetry Normalization) includes:

1. **Validated Corner Detector** - Production-ready API with proven accuracy
2. **Test Harness** - Automated validation pipeline for regression testing
3. **Ground Truth Database** - Hand-labeled baselines for major test tracks
4. **Performance Benchmarks** - Known latency and memory characteristics
5. **Integration Points** - Clear API for both OLAP and live telemetry processing

**Sprint 2 can then focus purely on normalization algorithms without re-validating corner detection.**

---

***Ready for implementation sprint!***
