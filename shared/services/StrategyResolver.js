/**
 * StrategyResolver.js
 * Sovereign Resolver for the Cathedral Knowledge Doctrine (Wave 1: Pitstop & Strategy)
 * 
 * This service implements racing intelligence for fuel calculations, damage evaluation,
 * and tire management, mapping high-level session goals to actionable pit commands.
 */

class StrategyResolver {
    constructor(heuristics = {}) {
        this.heuristics = heuristics;
        this.safetyLapsDefault = heuristics.SessionEngine?.Fuel?.SafetyLapsDefault || 2;
    }

    /**
     * Calculates the fuel required to finish the session or reach the next window.
     * Supports both standard ICE and Hypercar (Energy/Fuel Ratio) models.
     */
    calculateFuelNeeded(ctx) {
        const { session, stint, carMeta } = ctx;
        if (!session || !stint) return 0;

        const remainingLaps = session.remainingLaps || 0;
        const avgConsumption = stint.avgFuelPerLap || 0;
        const isHypercar = carMeta?.isHybrid || carMeta?.isHypercar;

        // Base ICE Calculation
        let fuelTarget = (remainingLaps + this.safetyLapsDefault) * avgConsumption;

        // Hypercar Energy Optimization (mined from LMU REST Provider)
        if (isHypercar && stint.avgEnergyPerLap > 0) {
            const energyConsumption = stint.avgEnergyPerLap;
            const fuelConsumption = stint.avgFuelPerLap;
            // Formula: ((100 / energyConsumption * fuelConsumption) + safetyFuel) / 100
            // This represents the fuel ratio to set in the car's energy management system.
            const targetRatio = ((100 / energyConsumption * fuelConsumption) + (this.heuristics.SessionSettings?.Fuel?.SafetyMargin || 4)) / 100;
            return { type: 'HYBRID', liters: fuelTarget, ratio: targetRatio };
        }

        return { type: 'ICE', liters: Math.max(0, fuelTarget - (ctx.telemetry?.fuelLevel || 0)) };
    }

    /**
     * Evaluates damage and recommends repair levels.
     * Maps to Kunos indexed damage (0: None, 1: Bodywork, 2: Suspension)
     */
    evaluateDamage(telemetry) {
        const bodyDamage = telemetry.carDamage?.body || 0;
        const suspensionDamage = telemetry.carDamage?.suspension || 0;
        const engineDamage = telemetry.carDamage?.engine || 0;

        // Thresholds
        if (suspensionDamage > 0.05 || engineDamage > 0.02) return 2; // Suspension/Engine repair (Major)
        if (bodyDamage > 0.1) return 1; // Bodywork repair (Minor)
        return 0; // No repair
    }

    /**
     * Determines if tires should be changed based on wear and compound life.
     */
    shouldChangeTires(stint) {
        if (!stint.tireWear) return false;
        const maxWear = Math.max(...stint.tireWear);
        const wearThreshold = this.heuristics.SessionEngine?.Tires?.WearThreshold || 0.6; // 60% wear
        return maxWear > wearThreshold;
    }

    /**
     * Resolves a full pit plan
     */
    resolvePitPlan(ctx) {
        const fuel = this.calculateFuelNeeded(ctx);
        const damageLevel = this.evaluateDamage(ctx.telemetry);
        const changeTires = this.shouldChangeTires(ctx.stint);

        return {
            fuel,
            damageLevel,
            changeTires,
            compound: ctx.session.recommendedCompound || 'Dry',
            timestamp: Date.now()
        };
    }
}

module.exports = StrategyResolver;
