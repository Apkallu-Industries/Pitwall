/**
 * Unit Test Templates - Corner Detection Helper Functions
 * ======================================================
 * Comprehensive test templates for all corner detection helper functions.
 * Run with: npm test -- tests/corner-detection/unit-tests.test.js
 */

const assert = require('assert');
const {
  detectPhasesInRegion,
  computeMetrics, 
  buildFingerprint,
  calculateRMSDeviation,
  calculateSmoothnessMetric,
  calculateRiskLevel,
  calculateTimeOptimality
} = require('../../src/telemetry/corner-detection/corner-detection-core.cjs');

describe('Corner Detection Unit Tests', () => {
  
  // ================ SIGNAL PROCESSING TESTS ================
  
  describe('calculateRMSDeviation', () => {
    it('should return 0 for empty array', () => {
      assert.strictEqual(calculateRMSDeviation([]), 0);
    });
    
    it('should return 0 for array with identical values', () => {
      assert.strictEqual(calculateRMSDeviation([5, 5, 5, 5]), 0);
    });
    
    it('should calculate correct RMS for known values', () => {
      // Test case: [0, 1, 2] -> mean=1, deviations=[-1,0,1] -> RMS = sqrt(2/3) ≈ 0.816
      const result = calculateRMSDeviation([0, 1, 2]);
      assert.ok(Math.abs(result - 0.816) < 0.01, `Expected ~0.816, got ${result}`);
    });
    
    it('should handle negative values correctly', () => {
      const result = calculateRMSDeviation([-2, 0, 2]);
      assert.ok(result > 0, 'Should handle negative values');
    });
  });
  
  describe('calculateSmoothnessMetric', () => {
    it('should return 1.0 for perfectly smooth data', () => {
      assert.strictEqual(calculateSmoothnessMetric([1, 1, 1, 1]), 1.0);
    });
    
    it('should return lower values for jagged data', () => {
      const smooth = calculateSmoothnessMetric([1, 1, 1, 1]);
      const jagged = calculateSmoothnessMetric([1, 5, 1, 5]);
      assert.ok(smooth > jagged, 'Smooth data should score higher than jagged');
    });
    
    it('should handle edge cases', () => {
      assert.strictEqual(calculateSmoothnessMetric([]), 1.0);
      assert.strictEqual(calculateSmoothnessMetric([5]), 1.0);
    });
    
    it('should normalize appropriately', () => {
      const result = calculateSmoothnessMetric([0, 10, 0, 10]); // High variation
      assert.ok(result >= 0 && result <= 1, 'Should normalize to 0-1 range');
    });
  });
  
  describe('calculateRiskLevel', () => {
    it('should return 0 for zero risk inputs', () => {
      const risk = calculateRiskLevel({
        speedLoss: 0,
        lineDeviation: 0,
        maxLateralOffset: 0
      });
      assert.strictEqual(risk, 0);
    });
    
    it('should return 1 for maximum risk inputs', () => {
      const risk = calculateRiskLevel({
        speedLoss: 1.0, // 100% speed loss
        lineDeviation: 10, // 10m deviation (>5m threshold)
        maxLateralOffset: 20 // 20m offset (>8m threshold)
      });
      assert.strictEqual(risk, 1.0);
    });
    
    it('should calculate intermediate risk correctly', () => {
      const risk = calculateRiskLevel({
        speedLoss: 0.5, // 50% speed loss
        lineDeviation: 2.5, // 2.5m deviation (half of 5m threshold)
        maxLateralOffset: 4 // 4m offset (half of 8m threshold)  
      });
      assert.ok(risk > 0.3 && risk < 0.7, `Expected moderate risk, got ${risk}`);
    });
  });
  
  // ================ PHASE DETECTION TESTS ================
  
  describe('detectPhasesInRegion', () => {
    
    function createMockSignals() {
      return {
        speedMs: [50, 45, 35, 25, 30, 40, 50], // km/h -> m/s conversion would be /3.6
        speedDeriv: [-0.5, -2.0, -1.5, 0.5, 1.0, 1.0, 0.5], // Decel then accel
        headingRate: [0, 0.02, 0.08, 0.1, 0.06, 0.02, 0], // Turn-in at index 3
        lateral: [0, -1, -3, -5, -3, -1, 0], // Left turn
        trackPos: [0, 50, 100, 150, 200, 250, 300] // 50m intervals
      };
    }
    
    const mockConfig = {
      sampleRateHz: 10, // 10Hz for simple testing
      decelThreshold: -1.0,
      brakeHoldMs: 100, // 1 sample at 10Hz
      turnInThreshold: 0.05,
      minCornerSamples: 3
    };
    
    it('should detect valid phase sequence', () => {
      const signals = createMockSignals();
      const region = { start: 1, end: 5 };
      
      const phases = detectPhasesInRegion(region, signals, mockConfig);
      
      assert.ok(phases, 'Should detect phases');
      assert.ok(phases.brakeIndex <= phases.turnInIndex, 'Brake should come before turn-in');
      assert.ok(phases.turnInIndex <= phases.apexIndex, 'Turn-in should come before apex');
      assert.ok(phases.apexIndex <= phases.exitIndex, 'Apex should come before exit');
      assert.ok(phases.confidence > 0 && phases.confidence <= 1, 'Confidence should be 0-1');
    });
    
    it('should return null for too small regions', () => {
      const signals = createMockSignals();
      const region = { start: 1, end: 2 }; // Only 2 samples
      
      const phases = detectPhasesInRegion(region, signals, mockConfig);
      assert.strictEqual(phases, null);
    });
    
    it('should find apex at minimum speed', () => {
      const signals = createMockSignals();
      signals.speedMs[3] = 10; // Make index 3 clearly the minimum
      const region = { start: 1, end: 5 };
      
      const phases = detectPhasesInRegion(region, signals, mockConfig);
      assert.strictEqual(phases.apexIndex, 3, 'Should find apex at minimum speed');
    });
  });
  
  // ================ METRICS COMPUTATION TESTS ================
  
  describe('computeMetrics', () => {
    
    function createMockTelemetry() {
      return {
        speedKph: [180, 150, 120, 80, 100, 140, 170],
        lateral: [0, -1, -2, -3, -2, -1, 0],
        trackPos: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6] // km
      };
    }
    
    const mockPhases = {
      brakeIndex: 1,
      turnInIndex: 2,
      apexIndex: 3,
      exitIndex: 5
    };
    
    it('should compute basic speed metrics correctly', () => {
      const telemetry = createMockTelemetry();
      const region = { start: 0, end: 6 };
      
      const metrics = computeMetrics(region, mockPhases, telemetry);
      
      assert.strictEqual(metrics.entrySpeed, 180, 'Entry speed should match first sample');
      assert.strictEqual(metrics.apexSpeed, 80, 'Apex speed should match apex index');
      assert.strictEqual(metrics.exitSpeed, 140, 'Exit speed should match exit index');
      assert.strictEqual(metrics.speedLoss, 100, 'Speed loss should be entry - min');
    });
    
    it('should compute reasonable line metrics', () => {
      const telemetry = createMockTelemetry();
      const region = { start: 0, end: 6 };
      
      const metrics = computeMetrics(region, mockPhases, telemetry);
      
      assert.ok(metrics.lineDeviation >= 0, 'Line deviation should be non-negative');
      assert.ok(metrics.lineOptimality >= 0 && metrics.lineOptimality <= 1, 'Line optimality should be 0-1');
      assert.ok(metrics.cornerRadius > 0, 'Corner radius should be positive');
    });
    
    it('should compute risk assessment', () => {
      const telemetry = createMockTelemetry();
      const region = { start: 0, end: 6 };
      
      const metrics = computeMetrics(region, mockPhases, telemetry);
      
      assert.ok(metrics.riskLevel >= 0 && metrics.riskLevel <= 1, 'Risk level should be 0-1');
      assert.ok(metrics.safetyMargin >= 0 && metrics.safetyMargin <= 1, 'Safety margin should be 0-1');
      assert.ok(metrics.aggressiveness >= 0 && metrics.aggressiveness <= 1, 'Aggressiveness should be 0-1');
    });
  });
  
  // ================ FINGERPRINT TESTS ================
  
  describe('buildFingerprint', () => {
    
    function createMockMetrics() {
      return {
        brakingForce: 0.8,
        brakingEfficiency: 0.85,
        trailBrakingDepth: 0.1,
        turnInSharpness: 0.6,
        steeringSmootness: 0.9,
        lineOptimality: 0.75,
        lineDeviation: 1.5,
        lineConsistency: 0.9,
        apexSpeed: 80,
        entrySpeed: 180,
        exitSpeed: 140,
        speedConsistency: 0.85,
        timeOptimality: 0.78,
        riskLevel: 0.3,
        aggressiveness: 0.4
      };
    }
    
    const mockPhases = {
      brakeIndex: 10,
      turnInIndex: 15,
      apexIndex: 20,
      exitIndex: 30
    };
    
    const mockTrackMeta = {
      trackName: 'Test Track'
    };
    
    it('should produce 20-dimensional fingerprint', () => {
      const metrics = createMockMetrics();
      const fingerprint = buildFingerprint(metrics, mockPhases, mockTrackMeta);
      
      // Check all 20 dimensions are present
      const expectedFields = [
        'brakingTiming', 'brakingForce', 'brakingSmootness', 'trailBraking',
        'turnInTiming', 'turnInSharpness', 'steeringSmootness', 'steeringPrecision',
        'lineChoice', 'lineConsistency', 'lineOptimality', 'lineRisk',
        'carrySpeed', 'exitPriority', 'speedConsistency', 'speedOptimality',
        'riskTolerance', 'adaptability', 'confidence', 'efficiency'
      ];
      
      expectedFields.forEach(field => {
        assert.ok(typeof fingerprint[field] === 'number', `${field} should be a number`);
        assert.ok(fingerprint[field] >= 0 && fingerprint[field] <= 1, `${field} should be normalized 0-1: got ${fingerprint[field]}`);
      });
    });
    
    it('should normalize values correctly', () => {
      const metrics = createMockMetrics();
      const fingerprint = buildFingerprint(metrics, mockPhases, mockTrackMeta);
      
      // Check that fingerprint values are reasonable
      assert.ok(fingerprint.carrySpeed < 0.6, 'Carry speed should reflect significant speed loss');
      assert.ok(fingerprint.brakingForce === 0.8, 'Braking force should pass through directly');
      assert.ok(fingerprint.lineOptimality === 0.75, 'Line optimality should pass through directly');
    });
  });
  
  // ================ INTEGRATION TESTS ================
  
  describe('Integration Tests', () => {
    
    it('should handle complete corner detection pipeline', () => {
      // This would test the full pipeline with realistic data
      // For now, just ensure no crashes with valid inputs
      
      const mockSignals = {
        speedMs: Array(100).fill().map((_, i) => 50 - Math.sin(i * 0.1) * 20),
        speedDeriv: Array(100).fill().map((_, i) => Math.cos(i * 0.1) * 2),
        headingRate: Array(100).fill().map((_, i) => Math.sin(i * 0.05) * 0.1),
        lateral: Array(100).fill().map((_, i) => Math.cos(i * 0.08) * 3),
        trackPos: Array(100).fill().map((_, i) => i * 10) // 10m intervals
      };
      
      const region = { start: 10, end: 90 };
      const config = {
        sampleRateHz: 60,
        decelThreshold: -1.0,
        brakeHoldMs: 100,
        turnInThreshold: 0.05,
        minCornerSamples: 20
      };
      
      // Should not crash
      const phases = detectPhasesInRegion(region, mockSignals, config);
      
      if (phases) {
        const telemetry = {
          speedKph: mockSignals.speedMs.map(s => s * 3.6),
          lateral: mockSignals.lateral,
          trackPos: mockSignals.trackPos.map(p => p / 1000) // convert to km
        };
        
        const metrics = computeMetrics(region, phases, telemetry);
        const fingerprint = buildFingerprint(metrics, phases, { trackName: 'Test' });
        
        assert.ok(typeof metrics === 'object', 'Should produce metrics object');
        assert.ok(typeof fingerprint === 'object', 'Should produce fingerprint object');
      }
    });
  });
  
  // ================ EDGE CASE TESTS ================
  
  describe('Edge Cases', () => {
    
    it('should handle empty or invalid data gracefully', () => {
      assert.strictEqual(calculateRMSDeviation([]), 0);
      assert.strictEqual(calculateSmoothnessMetric([]), 1.0);
      assert.strictEqual(calculateSmoothnessMetric([5]), 1.0);
    });
    
    it('should handle extreme values without crashing', () => {
      const extremeRisk = calculateRiskLevel({
        speedLoss: 999,
        lineDeviation: 999,
        maxLateralOffset: 999
      });
      assert.strictEqual(extremeRisk, 1.0, 'Should cap risk at 1.0');
    });
    
    it('should handle zero or very small values', () => {
      const zeroRisk = calculateRiskLevel({
        speedLoss: 0,
        lineDeviation: 0,
        maxLateralOffset: 0
      });
      assert.strictEqual(zeroRisk, 0);
      
      const optimality = calculateTimeOptimality(0.1, 0.1, 0.1, 100);
      assert.ok(optimality >= 0 && optimality <= 1, 'Should handle very small speeds');
    });
  });
});

// ================ PERFORMANCE TESTS ================

describe('Performance Tests', () => {
  
  it('should process typical corner in <10ms', function() {
    this.timeout(100); // 100ms timeout for the entire test
    
    const startTime = performance.now();
    
    // Simulate typical corner processing
    const largeSignals = {
      speedMs: Array(300).fill().map((_, i) => 50 + Math.sin(i * 0.02) * 20),
      speedDeriv: Array(300).fill().map((_, i) => Math.cos(i * 0.02) * 1.5),
      headingRate: Array(300).fill().map((_, i) => Math.sin(i * 0.01) * 0.08),
      lateral: Array(300).fill().map((_, i) => Math.cos(i * 0.015) * 2.5),
      trackPos: Array(300).fill().map((_, i) => i * 5)
    };
    
    const region = { start: 50, end: 250 };
    const config = {
      sampleRateHz: 60,
      decelThreshold: -1.0,
      brakeHoldMs: 80,
      turnInThreshold: 0.05,
      minCornerSamples: 20
    };
    
    const phases = detectPhasesInRegion(region, largeSignals, config);
    
    const processingTime = performance.now() - startTime;
    assert.ok(processingTime < 10, `Processing should be <10ms, was ${processingTime.toFixed(2)}ms`);
    
    // Validate that phases were detected (optional - can be null for invalid regions)
    if (phases) {
      assert.ok(typeof phases === 'object', 'Phases should be an object when detected');
    }
  });
});

// ================ VALIDATION HELPERS ================

/**
 * Helper to validate that a metric value is reasonable
 */
function assertReasonableMetric(value, name, min = 0, max = 1000) {
  assert.ok(typeof value === 'number', `${name} should be a number`);
  assert.ok(!isNaN(value), `${name} should not be NaN`);
  assert.ok(isFinite(value), `${name} should be finite`);
  assert.ok(value >= min && value <= max, `${name} should be between ${min}-${max}, got ${value}`);
}

/**
 * Helper to validate fingerprint structure
 */
function assertValidFingerprint(fingerprint) {
  assert.ok(typeof fingerprint === 'object', 'Fingerprint should be an object');
  
  // All values should be normalized 0-1
  Object.entries(fingerprint).forEach(([key, value]) => {
    assertReasonableMetric(value, key, 0, 1);
  });
  
  // Should have exactly 20 dimensions
  assert.strictEqual(Object.keys(fingerprint).length, 20, 'Fingerprint should have 20 dimensions');
}

// Export helper functions for use in other test files
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    assertReasonableMetric,
    assertValidFingerprint
  };
}