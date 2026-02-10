// shared/services/ProgressionEngine.cjs
// Moved from backend/services/ProgressionEngine.cjs

const DriverSkillSnapshot = require('../models/DriverSkillSnapshot.cjs');

class ProgressionEngine {
    constructor() {
        this.paths = {
            perfectionist: {
                label: 'The Perfectionist',
                axes: ['consistency', 'brakingControl', 'steeringDiscipline'],
                milestones: [
                    { id: 'disciple_of_precision', label: 'Disciple of Precision', condition: (p) => p.avgScore > 85, laps: 5 },
                    { id: 'metronome', label: 'Metronome', condition: (p) => p.variance < 200, laps: 10 },
                    { id: 'absolute_control', label: 'Absolute Control', condition: (p) => p.steeringDiscipline > 90 }
                ]
            }
        };
    }

    async analyzeEvolution(driverId, days = 30) {
        const since = new Date();
        since.setDate(since.getDate() - days);
        try {
            const snapshots = await DriverSkillSnapshot.find({ driverId, timestamp: { $gte: since } }).sort({ timestamp: 1 });
            console.log(`[ProgressionEngine] Found ${snapshots.length} snapshots for ${driverId} since ${since.toISOString()}`);
            if (snapshots.length < 2) return null;
            const first = snapshots[0];
            const last = snapshots[snapshots.length - 1];
            const deltas = {
                brakingControl: last.brakingControl - first.brakingControl,
                steeringDiscipline: last.steeringDiscipline - first.steeringDiscipline,
                throttleDiscipline: last.throttleDiscipline - first.throttleDiscipline,
                consistency: last.consistency - first.consistency,
                adaptability: last.adaptability - first.adaptability,
                avgStress: last.avgStress - first.avgStress,
                avgFocus: last.avgFocus - first.avgFocus
            };
            const plateaus = Object.entries(deltas).filter(([axis, val]) => Math.abs(val) < 2).map(([axis]) => axis);
            return {
                window: `${days}d`,
                snapshotCount: snapshots.length,
                deltas,
                plateaus,
                activePath: 'perfectionist',
                peakFlowOverall: Math.max(...snapshots.map(s => s.peakFlow || 0))
            };
        } catch (e) {
            console.error('[ProgressionEngine] Error analyzing evolution:', e.message);
            return null;
        }
    }

    checkMilestones(snapshot, ctx) {
        if (!snapshot || !ctx) return [];
        const path = this.paths.perfectionist;
        const unlocked = [];
        const recentLaps = ctx.lap.lastNLaps || [];
        if (recentLaps.length >= 5) {
            const highQualityCount = recentLaps.slice(0, 5).filter(l => l.drivingScore?.overall >= 85).length;
            if (highQualityCount === 5) unlocked.push('disciple_of_precision');
        }
        if (ctx.stint.stintLaps >= 10 && snapshot.consistency >= 90) unlocked.push('metronome');
        if (snapshot.steeringDiscipline >= 90) unlocked.push('absolute_control');

        // Emotional Milestones (Path B)
        if (snapshot.peakFlow >= 95) unlocked.push('zen_master');
        if (snapshot.avgStress <= 10 && ctx.stint.stintLaps > 5) unlocked.push('stoic_pilot');

        return unlocked;
    }
}

module.exports = new ProgressionEngine();
