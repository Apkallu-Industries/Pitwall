# Corner Timeline Contract

***The Canonical Data Spine for Driver Behavioral Intelligence***

---

## 🎯 Executive Summary

This document defines the **Corner Timeline Contract** - the universal, canonical data structure for representing driver behavior within racing corners. This contract serves as the foundational spine that bridges live telemetry (shared memory) and historical data (OLAP/BLAP) into a unified behavioral intelligence system.

**Purpose**: Transform raw telemetry into comparable, analyzable driver behavioral signatures.

---

## 📐 Core Architecture Principles

### 1. **Universal Representation**

Every corner, on every track, with every car, produces the same canonical structure.

### 2. **Event-Driven Model**

Corners are decomposed into discrete behavioral events with precise timing and context.

### 3. **Multi-Resolution Analysis**

Support analysis at multiple granularities: micro-events, corner phases, full corners, sequences.

### 4. **Comparative by Design**

All metrics are normalized to enable cross-lap, cross-track, cross-driver comparison.

### 5. **Live + Historical Fusion**

Same contract serves both real-time coaching and historical analysis.

---

## 🏗️ Corner Timeline Schema

### Core Data Structure

```typescript
interface CornerTimeline {
  // === IDENTITY ===
  cornerID: string;           // Unique identifier for this corner instance
  trackID: string;            // Track identifier (e.g. "sebring_international")
  cornerNumber: number;       // Corner number on track (1-N)
  lapNumber: number;          // Lap number in session
  sessionID: string;          // Session identifier
  driverID: string;           // Driver identifier
  timestamp: number;          // Session timestamp (seconds)
  
  // === CONTEXT ===
  context: CornerContext;     // Session and car context
  
  // === SEGMENTATION ===
  phases: CornerPhases;       // Corner phase boundaries
  
  // === TELEMETRY ===
  telemetry: CornerTelemetry; // Raw and derived telemetry
  
  // === EVENTS ===
  events: CornerEvent[];      // Behavioral events within corner
  
  // === METRICS ===
  metrics: CornerMetrics;     // Computed behavioral metrics
  
  // === CLASSIFICATION ===
  archetype: CornerArchetype; // Behavioral archetype classification
  
  // === FINGERPRINT ===
  fingerprint: CornerFingerprint; // Normalized behavioral vector
}
```

### Context Definition

```typescript
interface CornerContext {
  // Session Info
  sessionType: 'practice' | 'qualifying' | 'race' | 'time_trial';
  sessionTime: number;        // Time remaining in session
  trackTemp: number;          // Track temperature (°C)
  airTemp: number;            // Air temperature (°C)
  weatherCondition: string;   // Weather state
  
  // Car State
  carModel: string;           // Car identifier
  fuelLevel: number;          // Fuel remaining (kg or %)
  tireCompound: string;       // Tire compound
  tireWear: number;           // Average tire wear (%)
  
  // Driver State  
  drivingAids: DrivingAids;   // Assist configuration
  lapProgress: number;        // Progress through current lap (0-1)
  previousLapTime: number;    // Previous lap time (seconds)
}

interface DrivingAids {
  autoClutch: boolean;
  autoBlip: boolean;
  tractionControl: boolean;
  abs: boolean;
  steeringAssist: boolean;
}
```

### Phase Segmentation

```typescript
interface CornerPhases {
  approach: PhaseWindow;      // Straight before corner
  braking: PhaseWindow;       // Brake application zone
  turnIn: PhaseWindow;        // Initial steering input
  apex: PhaseWindow;          // Minimum radius/maximum rotation
  exit: PhaseWindow;          // Power application zone
  departure: PhaseWindow;     // Straight after corner
}

interface PhaseWindow {
  startTrackPos: number;      // Track position (km) - start
  endTrackPos: number;        // Track position (km) - end
  startTime: number;          // Timeline offset (seconds) - start  
  endTime: number;            // Timeline offset (seconds) - end
  duration: number;           // Phase duration (seconds)
  distance: number;           // Phase distance (meters)
}
```

### Telemetry Structure

```typescript
interface CornerTelemetry {
  // Time Series (all arrays same length, time-aligned)
  timeOffsets: number[];      // Time from corner start (seconds)
  trackPosition: number[];    // Position along track centerline (km)
  lateralOffset: number[];    // Offset from racing line (meters, + = right)
  speed: number[];            // Speed (km/h)
  heading: number[];          // Car heading (radians)
  
  // Vehicle Dynamics
  throttle: number[];         // Throttle position (0-1)
  brake: number[];            // Brake pressure (0-1)
  steering: number[];         // Steering input (radians, + = right)
  gear: number[];             // Current gear
  
  // Physics
  gLongitudinal: number[];    // Longitudinal G-force
  gLateral: number[];         // Lateral G-force
  pitch: number[];            // Pitch angle (radians)
  roll: number[];             // Roll angle (radians)
  
  // Derived Metrics
  curvature: number[];        // Track curvature (1/radius)
  speedDelta: number[];       // Delta to reference lap (km/h)
  riskFactor: number[];       // Instantaneous risk assessment (0-1)
}
```

### Event Classification

```typescript
interface CornerEvent {
  type: CornerEventType;
  timestamp: number;          // Time from corner start (seconds)
  trackPosition: number;      // Track position (km)
  phase: keyof CornerPhases;  // Which phase this event occurred in
  intensity: number;          // Event intensity/magnitude (0-1)
  duration?: number;          // Event duration (seconds, for sustained events)
  metadata: Record<string, any>; // Event-specific data
}

enum CornerEventType {
  // Braking Events
  BRAKE_INITIAL = 'brake_initial',
  BRAKE_PEAK = 'brake_peak', 
  BRAKE_RELEASE = 'brake_release',
  BRAKE_TRAIL = 'brake_trail',
  
  // Steering Events  
  TURN_IN = 'turn_in',
  STEERING_PEAK = 'steering_peak',
  STEERING_UNWIND = 'steering_unwind',
  
  // Speed Events
  MIN_SPEED = 'min_speed',
  APEX_SPEED = 'apex_speed',
  THROTTLE_APPLICATION = 'throttle_application',
  
  // Risk Events
  OVERSTEER_MOMENT = 'oversteer_moment',
  UNDERSTEER_MOMENT = 'understeer_moment', 
  TRACTION_LOSS = 'traction_loss',
  
  // Precision Events
  RACING_LINE_DEVIATION = 'racing_line_deviation',
  OPTIMAL_PATH_HIT = 'optimal_path_hit',
}
```

### Behavioral Metrics

```typescript
interface CornerMetrics {
  // Speed Profile
  entrySpeed: number;         // Speed at corner entry (km/h)
  apexSpeed: number;          // Speed at apex (km/h)
  exitSpeed: number;          // Speed at corner exit (km/h)
  minSpeed: number;           // Minimum speed in corner (km/h)
  speedLoss: number;          // Total speed lost in corner (km/h)
  
  // Braking Analysis
  brakingDistance: number;    // Distance from brake to turn-in (meters)
  brakingForce: number;       // Peak brake pressure (0-1)
  brakingEfficiency: number;  // Smoothness of brake application (0-1)
  trailBrakingDepth: number;  // How far into corner braking continues (0-1)
  
  // Steering Analysis  
  turnInSharpness: number;    // Rate of initial steering input (rad/sec)
  steeringSmootness: number;  // Smoothness of steering inputs (0-1)
  steeringSaturation: number; // Peak steering angle used (0-1)
  
  // Line Analysis
  lineDeviation: number;      // RMS deviation from racing line (meters)
  lineOptimality: number;     // How close to optimal path (0-1)
  cornerRadius: number;       // Average radius through corner (meters)
  
  // Risk Assessment
  riskLevel: number;          // Overall risk level (0-1)
  safetyMargin: number;       // how much margin to limit (0-1)
  aggressiveness: number;     // Driving aggression level (0-1)
  
  // Efficiency
  timeInCorner: number;       // Total time in corner (seconds)
  timeOptimality: number;     // Time efficiency vs theoretical optimal (0-1)
  energyLoss: number;         // Energy dissipated in corner (joules)
  
  // Consistency
  deviationFromReference: number; // Delta to reference lap (seconds)
  lineConsistency: number;    // Consistency of racing line (0-1)
  speedConsistency: number;   // Consistency of speed profile (0-1)
}
```

### Archetype Classification

```typescript
interface CornerArchetype {
  primary: CornerStyle;       // Primary behavioral classification
  secondary?: CornerStyle;    // Secondary traits (for mixed styles)
  confidence: number;         // Classification confidence (0-1)
  adaptationFactor: number;   // How much style adapted to conditions (0-1)
}

enum CornerStyle {
  // Braking Styles
  EARLY_BRAKER = 'early_braker',           // Conservative, early brake points
  LATE_BRAKER = 'late_braker',             // Aggressive, late brake points  
  TRAIL_BRAKER = 'trail_braker',           // Carries brake deep into corner
  THRESHOLD_BRAKER = 'threshold_braker',    // Maximum brake force efficiency
  
  // Line Styles
  EARLY_APEX = 'early_apex',               // Early turn-in, sacrifices exit
  LATE_APEX = 'late_apex',                 // Late turn-in, optimizes exit
  GEOMETRIC_APEX = 'geometric_apex',       // Follows geometric racing line
  DEFENSIVE_LINE = 'defensive_line',       // Prioritizes track position
  
  // Speed Styles
  MINIMUM_TIME = 'minimum_time',           // Pure speed optimization
  TIRE_CONSERVATION = 'tire_conservation', // Preserves tire life
  FUEL_CONSERVATION = 'fuel_conservation', // Optimizes fuel consumption
  CONSISTENT_PACE = 'consistent_pace',     // Values consistency over outright pace
  
  // Risk Styles
  AGGRESSIVE = 'aggressive',               // High risk, high reward
  CONTROLLED = 'controlled',               // Calculated risks
  CONSERVATIVE = 'conservative',           // Risk minimization
  ADAPTIVE = 'adaptive',                   // Style varies with conditions
}
```

### Behavioral Fingerprint Vector

```typescript
interface CornerFingerprint {
  // Normalized vector representing driver behavioral signature
  // All values normalized to 0-1 for cross-corner comparison
  
  // Braking Signature (4 dimensions)
  brakingTiming: number;      // Early (0) to Late (1)
  brakingForce: number;       // Light (0) to Heavy (1)
  brakingSmootness: number;   // Abrupt (0) to Smooth (1)  
  trailBraking: number;       // None (0) to Deep (1)
  
  // Steering Signature (4 dimensions)
  turnInTiming: number;       // Early (0) to Late (1)
  turnInSharpness: number;    // Gradual (0) to Sharp (1)
  steeringSmootness: number;  // Jerky (0) to Smooth (1)
  steeringPrecision: number;  // Imprecise (0) to Precise (1)
  
  // Line Signature (4 dimensions)
  lineChoice: number;         // Inside (0) to Outside (1)
  lineConsistency: number;    // Variable (0) to Consistent (1)
  lineOptimality: number;     // Suboptimal (0) to Optimal (1)
  lineRisk: number;           // Safe (0) to Risky (1)
  
  // Speed Signature (4 dimensions)
  carrySpeed: number;         // Conservative (0) to Aggressive (1)
  exitPriority: number;       // Entry focused (0) to Exit focused (1)
  speedConsistency: number;   // Variable (0) to Consistent (1)
  speedOptimality: number;    // Suboptimal (0) to Optimal (1)
  
  // Meta Signature (4 dimensions)
  riskTolerance: number;      // Conservative (0) to Aggressive (1)
  adaptability: number;       // Rigid (0) to Adaptive (1)
  confidence: number;         // Tentative (0) to Confident (1)
  efficiency: number;         // Wasteful (0) to Efficient (1)
}
```

---

## 🧮 Segmentation Algorithms

### Corner Detection

```typescript
interface CornerDetectionConfig {
  curvatureThreshold: number;     // Minimum curvature to classify as corner
  minCornerLength: number;        // Minimum distance for valid corner (meters)
  speedReductionThreshold: number; // Minimum speed reduction to classify corner
  lateralGThreshold: number;      // Minimum lateral G to classify corner
}

// Default detection parameters
const DEFAULT_CORNER_DETECTION: CornerDetectionConfig = {
  curvatureThreshold: 0.001,      // 1000m radius minimum
  minCornerLength: 50,            // 50 meter minimum
  speedReductionThreshold: 5,     // 5 km/h minimum reduction
  lateralGThreshold: 0.2          // 0.2G minimum lateral force
};
```

### Phase Boundary Detection

```typescript
// Approach Phase: Last 200m of straight before braking
// Braking Phase: First brake input to turn-in
// Turn-in Phase: Steering input initiation to steering peak
// Apex Phase: ±20% around minimum radius point  
// Exit Phase: Steering unwind to throttle application
// Departure Phase: Full throttle to next corner approach

interface PhaseDetectionAlgorithms {
  detectBrakePoint(telemetry: CornerTelemetry): number;
  detectTurnIn(telemetry: CornerTelemetry): number; 
  detectApex(telemetry: CornerTelemetry): number;
  detectThrottlePoint(telemetry: CornerTelemetry): number;
  detectCornerExit(telemetry: CornerTelemetry): number;
}
```

---

## 📊 Normalization Rules

### Cross-Corner Normalization

All metrics normalized to enable comparison:

1. **Time Normalization**: All timings as percentages of total corner time
2. **Distance Normalization**: All distances as percentages of corner length  
3. **Speed Normalization**: All speeds as percentages of entry speed or track-specific reference
4. **G-Force Normalization**: All forces as percentages of car's theoretical maximum
5. **Line Normalization**: All deviations relative to track width

### Reference Baseline System

```typescript
interface ReferenceBaseline {
  trackID: string;
  cornerNumber: number;
  carClass: string;           // GT3, Formula, etc.
  
  // Reference values for normalization
  referenceTime: number;      // Theoretical optimal corner time
  referencePath: number[];    // Optimal racing line coordinates
  referenceSpeed: number[];   // Optimal speed profile
  referenceInputs: ReferenceInputs; // Optimal input profile
}

interface ReferenceInputs {
  brakeProfile: number[];     // Optimal brake pressure curve
  throttleProfile: number[];  // Optimal throttle curve  
  steeringProfile: number[];  // Optimal steering curve
}
```

---

## 🔄 Data Fusion Pipeline

### Live Telemetry Integration

```typescript
interface LiveCornerProcessor {
  // Real-time corner detection and analysis
  processLiveSample(sample: TelemetrySample): void;
  detectCornerStart(): boolean;
  detectCornerEnd(): boolean;
  buildTimeline(): CornerTimeline;
  
  // Live coaching outputs
  generateLiveCoaching(): CoachingMessage[];
  generateLiveDelta(): DeltaMessage;
}
```

### Historical Data Integration  

```typescript
interface HistoricalCornerProcessor {
  // Process OLAP/BLAP files into corner timelines
  processOLAPFile(olapData: OLAPData): CornerTimeline[];
  processBLAPFile(blapData: BLAPData): CornerTimeline[];
  
  // Build reference baselines from historical data
  buildReferenceBaseline(timelines: CornerTimeline[]): ReferenceBaseline;
  updateBaseline(newTimeline: CornerTimeline): void;
}
```

---

## 🎯 Usage Examples

### Real-Time Corner Analysis

```typescript
// Live processing during session
const liveProcessor = new LiveCornerProcessor();
const historicalProcessor = new HistoricalCornerProcessor();

// Process live telemetry
iracing.onTelemetryUpdate((sample) => {
  liveProcessor.processLiveSample(sample);
  
  if (liveProcessor.detectCornerEnd()) {
    const timeline = liveProcessor.buildTimeline();
    
    // Compare to historical baseline
    const baseline = historicalProcessor.getBaseline(
      timeline.trackID, 
      timeline.cornerNumber
    );
    
    // Generate coaching
    const coaching = generateCoaching(timeline, baseline);
    pitwall.displayCoaching(coaching);
  }
});
```

### Historical Analysis

```typescript
// Analyze driver improvement over time
const timelines = historicalProcessor.processAllOLAP(driverFiles);
const cornerAnalysis = analyzeCornerProgression(timelines, 'monza_t1');

// Build behavioral fingerprint
const fingerprint = buildDriverFingerprint(timelines);
const driverArchetype = classifyDriverStyle(fingerprint);
```

### Cross-Driver Comparison

```typescript
// Compare two drivers on same corner
const driver1Timelines = getCornerTimelines('driver1', 'spa_t1');
const driver2Timelines = getCornerTimelines('driver2', 'spa_t1');

const comparison = compareDrivers(driver1Timelines, driver2Timelines);
const coachingInsights = generateComparisonCoaching(comparison);
```

---

## 🚀 Implementation Roadmap

### Phase 2A: Foundation (Current)

- [x] Define Corner Timeline Contract ← **WE ARE HERE**
- [ ] Implement corner detection algorithms
- [ ] Build phase segmentation system
- [ ] Create telemetry normalization pipeline

### Phase 2B: Live Integration  

- [ ] Build live corner processor
- [ ] Integrate with iRacing shared memory
- [ ] Implement real-time coaching generation
- [ ] Add live delta calculations

### Phase 2C: Historical Integration

- [ ] Build OLAP/BLAP corner extractor
- [ ] Implement reference baseline system  
- [ ] Create behavioral fingerprint algorithms
- [ ] Build driver archetype classification

### Phase 2D: Intelligence Layer

- [ ] Build cross-corner comparison system
- [ ] Implement driver evolution tracking
- [ ] Create coaching insight generation
- [ ] Add achievement and milestone tracking

---

## 🔬 Validation Framework

### Contract Validation

```typescript
// Ensure all corner timelines conform to contract
interface CornerTimelineValidator {
  validateSchema(timeline: CornerTimeline): ValidationResult;
  validateTelemetryConsistency(timeline: CornerTimeline): ValidationResult;
  validatePhaseSegmentation(timeline: CornerTimeline): ValidationResult;
  validateMetricsCalculation(timeline: CornerTimeline): ValidationResult;
}
```

### Behavioral Validation

```typescript  
// Ensure behavioral analysis produces sensible results
interface BehavioralValidator {
  validateFingerprint(fingerprint: CornerFingerprint): ValidationResult;
  validateArchetype(archetype: CornerArchetype): ValidationResult;
  validateMetrics(metrics: CornerMetrics): ValidationResult;
  validateNormalization(timeline: CornerTimeline, baseline: ReferenceBaseline): ValidationResult;
}
```

---

## 📝 Contract Governance

### Version Control

- **Current Version**: 1.0.0
- **Stability**: Draft → Alpha → Beta → Stable
- **Breaking Changes**: Require major version increment
- **Backward Compatibility**: Maintained for previous major version

### Extension Points

- **Custom Events**: `CornerEvent.metadata` allows event-specific data
- **Custom Metrics**: `CornerMetrics` can be extended with domain-specific calculations
- **Custom Archetypes**: `CornerStyle` enum can be extended with new classifications
- **Custom Context**: `CornerContext` can be extended with additional environmental factors

### Quality Gates

- All timeline data must pass schema validation
- All metrics must be mathematically derivable from telemetry
- All fingerprints must be normalized to 0-1 range
- All comparisons must use consistent reference baselines

---

## 🎭 The Philosophy

***"A corner is not just a geometric arc through space — it's a behavioral signature, a moment where physics meets psychology, where theory meets practice, where the driver's mind materializes as data."***

The Corner Timeline Contract transforms racing from art to science while preserving the art within the science. It's the Rosetta Stone that translates driver behavior into architectural intelligence.

**This contract doesn't replace intuition — it augments it with precision.**

---

***End of Corner Timeline Contract v1.0.0***
