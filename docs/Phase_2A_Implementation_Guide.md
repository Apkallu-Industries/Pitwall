# Phase 2A Implementation Guide

***Sprint 1: Corner Detection Algorithms - Solo Developer Edition***

---

## 🚀 Ready to Code (Population: 1)

**Team DDRE** (aka just you) now has everything needed to implement Phase 2A Sprint 1:

### ✅ **Foundation Complete**

- [x] Corner Timeline Contract - Canonical data spine
- [x] OLAP/BLAP binary schema - Clean telemetry source
- [x] Production API specification - Clear implementation target

### 👤 **Solo Sprint Reality Check**

```text
Your Team:
├── Lead Engineer: You
├── Backend Developer: Also you  
├── QA Engineer: Still you
├── DevOps: Surprisingly, you
└── Product Manager: You (arguing with yourself about requirements)
```

**"I don't always do code reviews... but when I do, I argue with my past self."*

### ✅ ***Foundation Complete**

- [x] Corner Timeline Contract - Canonical data spine
- [x] OLAP/BLAP binary schema - Clean telemetry source
- [x] Production API specification - Clear implementation target

### 📁 **Implementation Artifacts**

```text
src/telemetry/corner-detection/
├── corner-detector.cjs          # Main API with pseudocode implementation  
├── signal-processing.cjs        # Signal derivation utilities
└── corner-classification.cjs    # [TODO] Archetype classification

validation/
└── corner-timeline-validator.cjs # Contract schema validation

tests/
├── corner-detection-test-plan.md # Complete test strategy
└── fixtures/
    └── corner-timeline-examples.json # Reference outputs
```

---

## ⚡ Quick Implementation Path

### **Step 1: Get Base Detection Working (1-2 days)**

```javascript
// Start with this minimal implementation
const { detectCorners } = require('./src/telemetry/corner-detection/corner-detector.cjs');

// Test against OLAP Lap 1 data
const olapData = loadCleanOLAP('monza_simple.olap'); 
const corners = detectCorners(olapData.telemetry, MONZA_META, olapData.sessionMeta);

console.log(`Detected ${corners.length} corners`);
corners.forEach(corner => {
  console.log(`Corner ${corner.cornerNumber}: ${corner.metrics.entrySpeed} -> ${corner.metrics.apexSpeed} km/h`);
});
```

### **Step 2: Implement Core Detection Logic (3-4 days)**

Fill in these key functions in `corner-detector.cjs`:

- `detectCornerCandidates()` - Curvature + speed analysis
- `refineCornerBoundaries()` - Phase detection
- `calculateBehavioralMetrics()` - Metrics computation

### **Step 3: Add Validation & Testing (2-3 days)**  

```javascript
// Validate every output
const validation = validateCornerTimeline(corner);
if (!validation.valid) {
  console.error('Validation failed:', validation.errors);
}

// Run test suite
npm test -- tests/corner-detection/
```

### **Step 4: Production Integration (1 day)**

Connect to existing OLAP pipeline and live telemetry.

---

## 🎯 **Sprint 1 Success Criteria Checklist**

### **Functional Requirements**

- [ ] `detectCorners()` API produces valid Corner Timeline arrays
- [ ] Corner detection F1 score ≥ 0.92 vs baseline (Monza, Spa test tracks)  
- [ ] All outputs pass contract schema validation
- [ ] Handles OLAP Lap 1 data correctly (skips garbage laps)
- [ ] Phase sequence detection works (approach → braking → apex → exit)

### **Performance Requirements**

- [ ] Detection latency <150ms for typical lap (3000 samples)
- [ ] Memory usage stable across 1000 iterations
- [ ] No memory leaks or crashes on malformed OLAP data

### **Integration Requirements**

- [ ] Works with existing OLAP parser from `iRacing/olap-schema.cjs`
- [ ] Outputs ready for Sprint 2 (Telemetry Normalization)
- [ ] Test harness provides regression testing for Sprint 2+

---

## 🔧 **Solo Implementation Strategy**

### **"Team of One" Development Approach**

```javascript
// Day 1 You: "Let's build something amazing!"
function detectCornerCandidates(telemetry, derived) {
  // Just use curvature threshold - get something working first
  return findHighCurvatureRegions(derived.curvature);
}

// Day 3 You: "Past me was an idiot, let me fix this..."  
function detectCornerCandidates(telemetry, derived) {
  const curvatureRegions = findHighCurvatureRegions(derived.curvature);
  return filterBySpeedReduction(curvatureRegions, telemetry.speed);
}

// Day 5 You: "Actually, past me wasn't terrible..."
function detectCornerCandidates(telemetry, derived) {
  // Add sophisticated merging, phase detection, etc.
  // (You've now become friends with your past self)
}
```

### **Solo Developer Survival Kit** ☕

- **Rubber Duck Debugging**: Mandatory desk companion
- **Git Commits**: Your only witnesses to progress  
- **Console.log()**: Your best friend and therapist
- **Stack Overflow**: Your extended team (population: internet)

### **Start Simple, Iterate** (Solo Edition)

```javascript
// Phase 1: Basic corner detection
function detectCornerCandidates(telemetry, derived) {
  // Just use curvature threshold - get something working first
  return findHighCurvatureRegions(derived.curvature);
}

// Phase 2: Add speed analysis  
function detectCornerCandidates(telemetry, derived) {
  const curvatureRegions = findHighCurvatureRegions(derived.curvature);
  return filterBySpeedReduction(curvatureRegions, telemetry.speed);
}

// Phase 3: Add sophisticated merging, phase detection, etc.
```

### **Use OLAP Clean Data First**

```javascript
// Test with known-good OLAP Lap 1 data first
const cleanTelemetry = preprocessTelemetry(olapData.lap1); // Skip garbage laps
const corners = detectCorners(cleanTelemetry, trackMeta, sessionMeta);

// Only add live telemetry integration after OLAP validation passes
```

### **Validate Early and Often**

```javascript
// Add validation to every function
function buildCornerTimeline(corner, cornerNumber, telemetry, derived, trackMeta, sessionMeta) {
  const timeline = {
    cornerID: generateCornerID(cornerNumber, sessionMeta),
    // ... build timeline
  };
  
  // Validate before returning
  const validation = validateCornerTimeline(timeline);
  if (!validation.valid) {
    throw new Error(`Invalid timeline: ${validation.errors.join(', ')}`);
  }
  
  return timeline;
}
```

---

## 📊 **Testing Strategy**

### **Development Testing**

```javascript
// Quick validation during development
node src/telemetry/corner-detection/test-single.cjs monza_simple.olap

// Expected output:
// ✅ Detected 4 corners
// ✅ All timelines pass validation  
// ✅ Phase sequences valid
// ⚠️  Corner 3 low confidence (0.67) - check detection logic
```

### **Regression Testing**

```javascript
// Full test suite for CI/CD
npm run test:corner-detection

// Performance benchmarking  
npm run benchmark:corner-detection
```

### **Manual Validation**

Use the example outputs in `tests/fixtures/corner-timeline-examples.json` as reference for:

- Correct behavioral fingerprint ranges
- Realistic metrics values  
- Proper phase timing
- Valid event sequences

---

## 🎯 **Next Sprint Handoff**

When Sprint 1 completes successfully:

### **Sprint 2 Gets:**

- ✅ **Production Corner Detector** - Validated, tested, performant
- ✅ **Corner Timeline Database** - Clean canonical format
- ✅ **Regression Test Suite** - Protects against future changes
- ✅ **Performance Baselines** - Known latency/memory characteristics

### **Sprint 2 Builds:**

- **Telemetry Normalization** - Cross-track comparable metrics
- **Reference Baselines** - Track/car specific optimal values  
- **Fingerprint Stability** - Consistent behavioral signatures
- **Live Integration** - Real-time corner analysis from shared memory

---

## 🚀 **Go Build!**

You have everything needed:

- **Clear API specification**
- **Production-ready starter code**
- **Comprehensive test plan**
- **Validation framework**
- **Reference examples**

**Quality target: F1 score ≥ 0.92**  
**Timeline: Sprint 1 completion in 7-10 days**

The corner detection foundation will unlock the entire behavioral intelligence system. Once this sprint succeeds, Phase 2 becomes an engineering execution problem rather than a research problem.

***Time to turn telemetry into behavioral DNA!*** 🏁
