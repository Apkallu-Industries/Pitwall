// electron/services/__tests__/TelemetryCalculator.test.js
// Unit tests for TelemetryCalculator
// Validates all 8 core metric calculations

const TelemetryCalculator = require('../TelemetryCalculator');

describe('TelemetryCalculator', () => {
  let calculator;

  beforeEach(() => {
    calculator = new TelemetryCalculator();
  });

  // ============================================================================
  // Test Fixtures
  // ============================================================================

  const createSample = (overrides = {}) => ({
    timestamp: 1000,
    lapId: 'lap-1',
    lapDistance: 500,
    speed: 150,
    rpm: 6000,
    gear: 4,
    throttle: 0.8,
    brake: 0.0,
    steering: 15,
    clutch: 0.0,
    g: { lat: 1.2, long: 0.5, vert: -0.1 },
    position: { x: 100, y: 200, z: 0 },
    fuelLevel: 50,
    waterTemp: 85,
    oilTemp: 95,
    tirePressure: { FL: 28, FR: 28, RL: 26, RR: 26 },
    tireTemp: { FL: 80, FR: 82, RL: 75, RR: 76 },
    ...overrides,
  });

  // ============================================================================
  // Driver Input Rate Tests
  // ============================================================================

  describe('calculateThrottleRate', () => {
    it('should calculate positive throttle rate (application)', () => {
      const previous = createSample({ timestamp: 1000, throttle: 0.5 });
      const current = createSample({ timestamp: 1100, throttle: 0.8 });
      const deltaTime = 0.1; // 100ms

      const rate = calculator.calculateThrottleRate(current, previous, deltaTime);
      
      // (0.8 - 0.5) * 100 / 0.1 = 300 %/s
      expect(rate).toBeCloseTo(300, 1);
    });

    it('should calculate negative throttle rate (release)', () => {
      const previous = createSample({ timestamp: 1000, throttle: 0.8 });
      const current = createSample({ timestamp: 1100, throttle: 0.3 });
      const deltaTime = 0.1;

      const rate = calculator.calculateThrottleRate(current, previous, deltaTime);
      
      // (0.3 - 0.8) * 100 / 0.1 = -500 %/s
      expect(rate).toBeCloseTo(-500, 1);
    });

    it('should return 0 when no previous sample', () => {
      const current = createSample();
      const rate = calculator.calculateThrottleRate(current, null, 0);
      expect(rate).toBe(0);
    });
  });

  describe('calculateBrakeRate', () => {
    it('should calculate positive brake rate (application)', () => {
      const previous = createSample({ timestamp: 1000, brake: 0.0 });
      const current = createSample({ timestamp: 1050, brake: 0.6 });
      const deltaTime = 0.05; // 50ms

      const rate = calculator.calculateBrakeRate(current, previous, deltaTime);
      
      // (0.6 - 0.0) * 100 / 0.05 = 1200 %/s
      expect(rate).toBeCloseTo(1200, 1);
    });

    it('should calculate negative brake rate (release)', () => {
      const previous = createSample({ timestamp: 1000, brake: 0.9 });
      const current = createSample({ timestamp: 1100, brake: 0.2 });
      const deltaTime = 0.1;

      const rate = calculator.calculateBrakeRate(current, previous, deltaTime);
      
      // (0.2 - 0.9) * 100 / 0.1 = -700 %/s
      expect(rate).toBeCloseTo(-700, 1);
    });
  });

  describe('calculateSteeringRate', () => {
    it('should calculate positive steering rate (turning right)', () => {
      const previous = createSample({ timestamp: 1000, steering: 10 });
      const current = createSample({ timestamp: 1100, steering: 25 });
      const deltaTime = 0.1;

      const rate = calculator.calculateSteeringRate(current, previous, deltaTime);
      
      // (25 - 10) / 0.1 = 150 deg/s
      expect(rate).toBeCloseTo(150, 1);
    });

    it('should calculate negative steering rate (turning left)', () => {
      const previous = createSample({ timestamp: 1000, steering: 20 });
      const current = createSample({ timestamp: 1100, steering: -10 });
      const deltaTime = 0.1;

      const rate = calculator.calculateSteeringRate(current, previous, deltaTime);
      
      // (-10 - 20) / 0.1 = -300 deg/s
      expect(rate).toBeCloseTo(-300, 1);
    });
  });

  // ============================================================================
  // Dynamics Tests
  // ============================================================================

  describe('calculateTotalAccel', () => {
    it('should calculate total acceleration magnitude', () => {
      const sample = createSample({
        g: { lat: 1.0, long: 0.5, vert: 0.2 }
      });

      const totalAccel = calculator.calculateTotalAccel(sample);
      
      // sqrt(1.0^2 + 0.5^2 + 0.2^2) = sqrt(1.29) ≈ 1.136
      expect(totalAccel).toBeCloseTo(1.136, 2);
    });

    it('should handle zero G forces', () => {
      const sample = createSample({
        g: { lat: 0, long: 0, vert: 0 }
      });

      const totalAccel = calculator.calculateTotalAccel(sample);
      expect(totalAccel).toBe(0);
    });

    it('should calculate high G scenario', () => {
      const sample = createSample({
        g: { lat: 2.5, long: -1.8, vert: -0.3 }
      });

      const totalAccel = calculator.calculateTotalAccel(sample);
      
      // sqrt(2.5^2 + 1.8^2 + 0.3^2) = sqrt(9.58) ≈ 3.095
      expect(totalAccel).toBeCloseTo(3.095, 2);
    });
  });

  // ============================================================================
  // Tire Analysis Tests
  // ============================================================================

  describe('calculateTireTempBias', () => {
    it('should calculate positive bias (front hotter)', () => {
      const sample = createSample({
        tireTemp: { FL: 90, FR: 92, RL: 80, RR: 82 }
      });

      const bias = calculator.calculateTireTempBias(sample);
      
      // Front avg: (90 + 92) / 2 = 91
      // Rear avg: (80 + 82) / 2 = 81
      // Bias: 91 - 81 = 10
      expect(bias).toBeCloseTo(10, 1);
    });

    it('should calculate negative bias (rear hotter)', () => {
      const sample = createSample({
        tireTemp: { FL: 75, FR: 77, RL: 85, RR: 87 }
      });

      const bias = calculator.calculateTireTempBias(sample);
      
      // Front avg: 76, Rear avg: 86, Bias: -10
      expect(bias).toBeCloseTo(-10, 1);
    });

    it('should return zero for balanced temps', () => {
      const sample = createSample({
        tireTemp: { FL: 80, FR: 80, RL: 80, RR: 80 }
      });

      const bias = calculator.calculateTireTempBias(sample);
      expect(bias).toBe(0);
    });
  });

  describe('calculateTirePressureBias', () => {
    it('should calculate positive bias (front higher)', () => {
      const sample = createSample({
        tirePressure: { FL: 29, FR: 29, RL: 27, RR: 27 }
      });

      const bias = calculator.calculateTirePressureBias(sample);
      
      // Front avg: 29, Rear avg: 27, Bias: 2
      expect(bias).toBeCloseTo(2, 1);
    });

    it('should calculate negative bias (rear higher)', () => {
      const sample = createSample({
        tirePressure: { FL: 26, FR: 26, RL: 28, RR: 28 }
      });

      const bias = calculator.calculateTirePressureBias(sample);
      
      // Front avg: 26, Rear avg: 28, Bias: -2
      expect(bias).toBeCloseTo(-2, 1);
    });
  });

  // ============================================================================
  // Fuel Consumption Tests
  // ============================================================================

  describe('calculateFuelConsumptionRate', () => {
    it('should calculate fuel consumption rate', () => {
      const previous = createSample({ timestamp: 1000, fuelLevel: 50 });
      const current = createSample({ timestamp: 61000, fuelLevel: 48 }); // 60s later
      const deltaTime = 60;

      const rate = calculator.calculateFuelConsumptionRate(current, previous, deltaTime);
      
      // Used: 50 - 48 = 2L in 60s = 2L/min
      expect(rate).toBeCloseTo(2.0, 1);
    });

    it('should return null when refueling (fuel increases)', () => {
      const previous = createSample({ timestamp: 1000, fuelLevel: 10 });
      const current = createSample({ timestamp: 2000, fuelLevel: 50 });
      const deltaTime = 1;

      const rate = calculator.calculateFuelConsumptionRate(current, previous, deltaTime);
      expect(rate).toBeNull();
    });

    it('should return null when no previous sample', () => {
      const current = createSample();
      const rate = calculator.calculateFuelConsumptionRate(current, null, 0);
      expect(rate).toBeNull();
    });

    it('should handle high consumption rate', () => {
      const previous = createSample({ timestamp: 1000, fuelLevel: 50 });
      const current = createSample({ timestamp: 11000, fuelLevel: 45 }); // 10s later
      const deltaTime = 10;

      const rate = calculator.calculateFuelConsumptionRate(current, previous, deltaTime);
      
      // Used: 5L in 10s = 30L/min
      expect(rate).toBeCloseTo(30.0, 1);
    });
  });

  // ============================================================================
  // Lap Context Tests
  // ============================================================================

  describe('calculateNormalizedLapDistance', () => {
    it('should calculate normalized distance with lap length', () => {
      calculator.setLapLength(2000); // 2km lap
      const sample = createSample({ lapDistance: 500 });

      const normalized = calculator.calculateNormalizedLapDistance(sample);
      
      // 500 / 2000 = 0.25
      expect(normalized).toBeCloseTo(0.25, 2);
    });

    it('should clamp to 0.0-1.0 range', () => {
      calculator.setLapLength(1000);
      
      // Test upper bound
      const sample1 = createSample({ lapDistance: 1200 });
      expect(calculator.calculateNormalizedLapDistance(sample1)).toBe(1.0);
      
      // Test lower bound
      const sample2 = createSample({ lapDistance: -50 });
      expect(calculator.calculateNormalizedLapDistance(sample2)).toBe(0.0);
    });

    it('should use lapDistPct fallback when available', () => {
      const sample = createSample({ lapDistance: null, lapDistPct: 0.75 });
      
      const normalized = calculator.calculateNormalizedLapDistance(sample);
      expect(normalized).toBe(0.75);
    });

    it('should return 0 when no lap context available', () => {
      const sample = createSample({ lapDistance: null, lapDistPct: null });
      
      const normalized = calculator.calculateNormalizedLapDistance(sample);
      expect(normalized).toBe(0);
    });
  });

  // ============================================================================
  // Integration Test - Full processSample
  // ============================================================================

  describe('processSample', () => {
    it('should calculate all metrics in one pass', () => {
      calculator.setLapLength(3000);
      
      const previous = createSample({
        timestamp: 1000,
        throttle: 0.5,
        brake: 0.0,
        steering: 10,
        fuelLevel: 50,
      });

      const current = createSample({
        timestamp: 1100, // 100ms later
        throttle: 0.9,
        brake: 0.2,
        steering: 25,
        fuelLevel: 49.9,
        lapDistance: 1500,
        g: { lat: 1.5, long: -0.8, vert: 0.1 },
        tireTemp: { FL: 85, FR: 87, RL: 78, RR: 80 },
        tirePressure: { FL: 28.5, FR: 28.5, RL: 27, RR: 27 },
      });

      const metrics = calculator.processSample(current, previous);

      // Validate all metrics are present
      expect(metrics).toHaveProperty('throttleRate');
      expect(metrics).toHaveProperty('brakeRate');
      expect(metrics).toHaveProperty('steeringRate');
      expect(metrics).toHaveProperty('totalAccel');
      expect(metrics).toHaveProperty('tireTempBias');
      expect(metrics).toHaveProperty('tirePressureBias');
      expect(metrics).toHaveProperty('fuelConsumptionRate');
      expect(metrics).toHaveProperty('normalizedLapDistance');

      // Spot check a few values
      expect(metrics.throttleRate).toBeCloseTo(400, 0); // (0.9-0.5)*100/0.1
      expect(metrics.normalizedLapDistance).toBeCloseTo(0.5, 1); // 1500/3000
      expect(metrics.totalAccel).toBeGreaterThan(1.0);
    });
  });
});
