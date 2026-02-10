// electron/services/TelemetryCalculator.js
// Pure calculation engine for deriving telemetry metrics
// Contract-first implementation following MoTeC-style analysis

/**
 * @typedef {Object} TelemetrySample
 * @property {number} timestamp - Unix timestamp in milliseconds
 * @property {string|null} lapId - Unique lap identifier
 * @property {number|null} lapDistance - Distance into current lap (meters)
 * @property {number} speed - Vehicle speed (km/h)
 * @property {number} rpm - Engine RPM
 * @property {number} gear - Current gear (-1=R, 0=N, 1-8=forward)
 * @property {number} throttle - Throttle position (0.0-1.0)
 * @property {number} brake - Brake pressure (0.0-1.0)
 * @property {number} steering - Steering angle (degrees, + = right)
 * @property {number} clutch - Clutch position (0.0-1.0)
 * @property {Object} g - G-forces
 * @property {number} g.lat - Lateral G (+ = right)
 * @property {number} g.long - Longitudinal G (+ = forward)
 * @property {number} g.vert - Vertical G (+ = up)
 * @property {Object} position - World position
 * @property {number} position.x - X coordinate (meters)
 * @property {number} position.y - Y coordinate (meters)
 * @property {number} position.z - Z coordinate (meters)
 * @property {number} fuelLevel - Fuel remaining (liters)
 * @property {number} waterTemp - Coolant temperature (°C)
 * @property {number} oilTemp - Oil temperature (°C)
 * @property {Object} tirePressure - Tire pressures (PSI)
 * @property {number} tirePressure.FL - Front left
 * @property {number} tirePressure.FR - Front right
 * @property {number} tirePressure.RL - Rear left
 * @property {number} tirePressure.RR - Rear right
 * @property {Object} tireTemp - Tire core temperatures (°C)
 * @property {number} tireTemp.FL - Front left
 * @property {number} tireTemp.FR - Front right
 * @property {number} tireTemp.RL - Rear left
 * @property {number} tireTemp.RR - Rear right
 * @property {Object} [wheelSpeed] - Optional: Wheel speeds (km/h)
 * @property {Object} [suspensionTravel] - Optional: Suspension travel (mm)
 */

/**
 * @typedef {Object} DerivedMetrics
 * @property {number} throttleRate - Throttle application rate (%/s)
 * @property {number} brakeRate - Brake application rate (%/s)
 * @property {number} steeringRate - Steering rate (deg/s)
 * @property {number} totalAccel - Total acceleration magnitude (G)
 * @property {number} tireTempBias - Tire temperature bias FL+FR vs RL+RR (°C)
 * @property {number} tirePressureBias - Tire pressure bias FL+FR vs RL+RR (PSI)
 * @property {number|null} fuelConsumptionRate - Fuel consumption (L/min)
 * @property {number} normalizedLapDistance - Lap progress (0.0-1.0)
 */

class TelemetryCalculator {
  constructor() {
    this.lapLength = null; // Set from session metadata
  }

  /**
   * Set lap length for normalized distance calculations
   * @param {number} length - Lap length in meters
   */
  setLapLength(length) {
    this.lapLength = length;
  }

  /**
   * Process a telemetry sample and calculate derived metrics
   * @param {TelemetrySample} current - Current sample
   * @param {TelemetrySample|null} previous - Previous sample (for rate calculations)
   * @returns {DerivedMetrics} Calculated metrics
   */
  processSample(current, previous) {
    const deltaTime = previous ? (current.timestamp - previous.timestamp) / 1000 : 0;

    return {
      // Driver inputs (Tier 1)
      throttleRate: this.calculateThrottleRate(current, previous, deltaTime),
      brakeRate: this.calculateBrakeRate(current, previous, deltaTime),
      steeringRate: this.calculateSteeringRate(current, previous, deltaTime),

      // Dynamics (Tier 1)
      totalAccel: this.calculateTotalAccel(current),

      // Tires (Tier 1)
      tireTempBias: this.calculateTireTempBias(current),
      tirePressureBias: this.calculateTirePressureBias(current),

      // Fuel (Tier 1)
      fuelConsumptionRate: this.calculateFuelConsumptionRate(current, previous, deltaTime),

      // Lap context (Tier 1)
      normalizedLapDistance: this.calculateNormalizedLapDistance(current),
    };
  }

  // ============================================================================
  // TIER 1 METRICS - Driver Input Rates
  // ============================================================================

  /**
   * Calculate throttle application/release rate
   * @param {TelemetrySample} current - Current sample
   * @param {TelemetrySample|null} previous - Previous sample
   * @param {number} deltaTime - Time delta in seconds
   * @returns {number} Throttle rate in %/s
   */
  calculateThrottleRate(current, previous, deltaTime) {
    if (!previous || deltaTime === 0) return 0;

    const delta = (current.throttle - previous.throttle) * 100; // Convert to percentage
    return delta / deltaTime; // %/s
  }

  /**
   * Calculate brake application/release rate
   * @param {TelemetrySample} current - Current sample
   * @param {TelemetrySample|null} previous - Previous sample
   * @param {number} deltaTime - Time delta in seconds
   * @returns {number} Brake rate in %/s
   */
  calculateBrakeRate(current, previous, deltaTime) {
    if (!previous || deltaTime === 0) return 0;

    const delta = (current.brake - previous.brake) * 100; // Convert to percentage
    return delta / deltaTime; // %/s
  }

  /**
   * Calculate steering rate
   * @param {TelemetrySample} current - Current sample
   * @param {TelemetrySample|null} previous - Previous sample
   * @param {number} deltaTime - Time delta in seconds
   * @returns {number} Steering rate in deg/s
   */
  calculateSteeringRate(current, previous, deltaTime) {
    if (!previous || deltaTime === 0) return 0;

    const delta = current.steering - previous.steering;
    return delta / deltaTime; // deg/s
  }

  // ============================================================================
  // TIER 1 METRICS - Dynamics
  // ============================================================================

  /**
   * Calculate total acceleration magnitude
   * @param {TelemetrySample} current - Current sample
   * @returns {number} Total acceleration in G
   */
  calculateTotalAccel(current) {
    // Defensive check for missing g-force data (common during iRacing init)
    if (!current.g) return 0;
    
    const { lat = 0, long = 0, vert = 0 } = current.g;
    return Math.sqrt(lat * lat + long * long + vert * vert); // G
  }

  // ============================================================================
  // TIER 1 METRICS - Tire Analysis
  // ============================================================================

  /**
   * Calculate tire temperature bias (front vs rear)
   * @param {TelemetrySample} current - Current sample
   * @returns {number} Temperature bias in °C (positive = front hotter)
   */
  calculateTireTempBias(current) {
    if (!current.tireTemp) return 0;
    const { FL = 0, FR = 0, RL = 0, RR = 0 } = current.tireTemp;
    const front = (FL + FR) / 2;
    const rear = (RL + RR) / 2;
    return front - rear; // °C
  }

  /**
   * Calculate tire pressure bias (front vs rear)
   * @param {TelemetrySample} current - Current sample
   * @returns {number} Pressure bias in PSI (positive = front higher)
   */
  calculateTirePressureBias(current) {
    if (!current.tirePressure) return 0;
    const { FL = 0, FR = 0, RL = 0, RR = 0 } = current.tirePressure;
    const front = (FL + FR) / 2;
    const rear = (RL + RR) / 2;
    return front - rear; // PSI
  }

  // ============================================================================
  // TIER 1 METRICS - Fuel Consumption
  // ============================================================================

  /**
   * Calculate fuel consumption rate
   * @param {TelemetrySample} current - Current sample
   * @param {TelemetrySample|null} previous - Previous sample
   * @param {number} deltaTime - Time delta in seconds
   * @returns {number|null} Fuel consumption in L/min (null if invalid)
   */
  calculateFuelConsumptionRate(current, previous, deltaTime) {
    if (!previous || deltaTime === 0) return null;

    const fuelUsed = previous.fuelLevel - current.fuelLevel;
    if (fuelUsed <= 0) return null; // Ignore refueling or invalid data

    // Convert to L/min
    return (fuelUsed / deltaTime) * 60;
  }

  // ============================================================================
  // TIER 1 METRICS - Lap Context
  // ============================================================================

  /**
   * Calculate normalized lap distance (0.0-1.0)
   * @param {TelemetrySample} current - Current sample
   * @returns {number} Normalized lap progress (0.0-1.0)
   */
  calculateNormalizedLapDistance(current) {
    // If we have lap distance and lap length, calculate normalized position
    if (current.lapDistance !== null && this.lapLength && this.lapLength > 0) {
      return Math.max(0, Math.min(1, current.lapDistance / this.lapLength));
    }

    // Fallback: use lapDistPct if available (already normalized)
    if (current.lapDistPct !== undefined && current.lapDistPct !== null) {
      return Math.max(0, Math.min(1, current.lapDistPct));
    }

    return 0; // No lap context available
  }
}

module.exports = TelemetryCalculator;
