// shared/services/TrainingPlanGenerator.cjs
// Moved from backend/services/TrainingPlanGenerator.cjs

class TrainingPlanGenerator {
    constructor() {
        this.drills = {
            trailbrake_master: {
                id: 'trailbrake_master',
                label: 'Trailbrake Master',
                focus: 'brakingControl',
                goal: 'Improve release smoothness and rotation',
                instruction: 'Focus on slowly bleeding off brake pressure as you approach the apex. Avoid sudden releases that upset the car.',
                metrics: ['brakeReleaseSmoothness']
            },
            apex_hunter: {
                id: 'apex_hunter',
                label: 'Apex Hunter',
                focus: 'steeringDiscipline',
                goal: 'Minimize mid-corner steering corrections',
                instruction: 'Aim for a single, smooth steering input in every corner. Avoid "sawing" at the wheel.',
                metrics: ['reversalRate', 'correctionMagnitude']
            },
            metronome_drill: {
                id: 'metronome_drill',
                label: 'Metronome',
                focus: 'consistency',
                goal: 'Minimize lap-to-lap variance',
                instruction: 'Focus on repeating the same marks every lap. Lap time is secondary to consistency.',
                metrics: ['lapTimeVariance']
            }
        };
    }

    /** Generate a plan for the driver */
    generatePlan(skillProfile, preferredPath = 'perfectionist') {
        if (!skillProfile) return null;
        const axisScores = [
            { axis: 'brakingControl', score: skillProfile.brakingControl },
            { axis: 'steeringDiscipline', score: skillProfile.steeringDiscipline },
            { axis: 'throttleDiscipline', score: skillProfile.throttleDiscipline },
            { axis: 'consistency', score: skillProfile.consistency }
        ];
        axisScores.sort((a, b) => a.score - b.score);
        const weakAxis = axisScores[0];
        const recommendedDrills = Object.values(this.drills).filter(d => d.focus === weakAxis.axis);
        return {
            timestamp: new Date().toISOString(),
            focusAxis: weakAxis.axis,
            focusScore: typeof weakAxis.score === 'number' ? weakAxis.score.toFixed(0) : '0',
            path: preferredPath,
            drills: recommendedDrills,
            summary: `Based on your Profile, we are focusing on your ${weakAxis.axis.replace(/([A-Z])/g, ' $1').toLowerCase()}.`
        };
    }
}

module.exports = new TrainingPlanGenerator();
