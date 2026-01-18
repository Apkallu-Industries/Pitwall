// src/telemetry/analysis/physicsRules.cjs
/**
 * Physics Interpretation and Analysis Rules.
 * Extracted from Simulator-Controller-main Driving Coach.
 */

/**
 * Calculates Yaw Slip (Understeer/Oversteer) using a geometric model.
 * @param {number} speedKmh - Current vehicle speed in km/h
 * @param {number} steerAngleNormalized - Steering input (-1 to 1)
 * @param {number} angularVelocityYaw - Current yaw rate (rad/s)
 * @param {object} carGeometry - { steerLockDeg, steerRatio, wheelbaseMm }
 * @returns {number} - Slip value (positive = understeer, negative = oversteer)
 */
function calculateYawSlip(speedKmh, steerAngleNormalized, angularVelocityYaw, carGeometry) {
    if (speedKmh < 40 || Math.abs(steerAngleNormalized) < 0.05) return 0;

    const { steerLockDeg = 900, steerRatio = 14, wheelbaseMm = 2700 } = carGeometry;

    // 1. Calculate the angle of the wheels in degrees
    const steeredAngleDegs = (steerAngleNormalized * steerLockDeg) / 2.0 / steerRatio;

    // 2. Convert to radians
    const steerAngleRadians = Math.abs(steeredAngleDegs) * (Math.PI / 180);

    // 3. Calculate ideal radius (Ackermann-like simplification)
    // R = wheelbase / sin(steerAngle)
    const wheelbaseMeter = wheelbaseMm / 1000;
    const radius = wheelbaseMeter / Math.sin(steerAngleRadians || 0.001);

    // 4. Calculate ideal angular velocity (Rad/s)
    // ω = v / R
    const speedMs = speedKmh / 3.6;
    const idealAngularVelocity = speedMs / radius;

    // 5. Compare real vs ideal. 
    // If real < ideal -> Understeer
    // If real > ideal -> Oversteer
    // Normalized by multiplying by sign of the turn
    const turnSign = Math.sign(steerAngleNormalized);
    const signedAngularVelocity = angularVelocityYaw * -turnSign; // Adjusting for coordinate system if needed

    const slip = idealAngularVelocity - Math.abs(angularVelocityYaw);

    return slip * (180 / Math.PI); // Return in degrees/s for easier thresholding
}

/**
 * Detects the corner phase based on longitudinal acceleration.
 * @param {number} gLong - Longitudinal G-force
 */
function getCornerPhase(gLong) {
    if (gLong < -0.2) return -1; // Braking / Entry
    if (gLong > 0.1) return 1;   // Accelerating / Exit
    return 0;                    // Mid-corner / Apex
}

/**
 * Computes ACC brake pad wear percentage based on compound and thickness.
 * Ported from legacy ACCProvider.ahk.
 */
function accComputeBrakePadWear(location, compound, thickness) {
    if (location === "Front") {
        switch (compound) {
            case 1: case 4:
                return Math.max(0, Math.min(100, 100 - ((thickness - 15) / 14 * 100)));
            case 2:
                return Math.max(0, Math.min(100, 100 - ((thickness - 13) / 16 * 100)));
            case 3:
                return Math.max(0, Math.min(100, 100 - ((thickness - 12) / 17 * 100)));
            default:
                return Math.max(0, Math.min(100, 100 - ((thickness - 14.5) / 14.5 * 100)));
        }
    } else {
        switch (compound) {
            case 1: case 4:
                return Math.max(0, Math.min(100, 100 - ((thickness - 15.5) / 13.5 * 100)));
            case 2:
                return Math.max(0, Math.min(100, 100 - ((thickness - 12.5) / 16.5 * 100)));
            case 3:
                return Math.max(0, Math.min(100, 100 - ((thickness - 12) / 17 * 100)));
            default:
                return Math.max(0, Math.min(100, 100 - ((thickness - 14.5) / 14.5 * 100)));
        }
    }
}

module.exports = { calculateYawSlip, getCornerPhase, accComputeBrakePadWear };
