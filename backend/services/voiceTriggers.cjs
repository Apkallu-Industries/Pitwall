const backendEmitter = require('../../shared/services/backendEmitter.cjs');
const voiceCoach = require('./voice-coach.cjs');
const SessionEngine = require('../../shared/services/SessionEngine.cjs');

/**
 * VoiceTriggers - Deterministic & Emotive Audio Orchestrator
 * Watches for milestones and dispatches speech cues.
 */
class VoiceTriggers {
    constructor() {
        this.lastSectorSpoken = -1;
        this.wellnessCheckCooldown = 0;
        this.OFF_TRACK_COOLDOWN = 30000; // 30s
        this.lastOffTrackFired = 0;
    }

    init() {
        console.log('[VoiceTriggers] Initializing Legend Engine audio links...');

        // 🏆 Listen for lap completions to celebrate improvements
        backendEmitter.on('telemetry:lapCompleted', (lap) => {
            const ctx = SessionEngine.getContext();
            if (ctx.lap.bestLap && lap.lapNumber === ctx.lap.bestLap.lapNumber) {
                voiceCoach.queueCoaching(`Fantastic lap! New session best, ${formatTimeSeconds(lap.lapTime)}.`, 'normal');
            }
        });

        // 🟩/🟪 Listen for sector completion (if adapter supports it)
        // For now, we'll hook into frame evaluation or generic sector events
        backendEmitter.on('telemetry:sectorCompleted', (data) => {
            // data: { sectorIndex, sectorTime, isPurple, isPersonalBest }
            if (data.isPurple) {
                voiceCoach.queueCoaching(`Purple sector ${data.sectorIndex + 1}!`, 'urgent');
            } else if (data.isPersonalBest) {
                voiceCoach.queueCoaching(`Green in sector ${data.sectorIndex + 1}.`, 'normal');
            }
        });

        // 🚨 Listen for incidents (Off-track)
        backendEmitter.on('telemetry:incident', (data) => {
            const now = Date.now();
            if (now - this.lastOffTrackFired < this.OFF_TRACK_COOLDOWN) return;

            if (data.type === 'off-track') {
                const lines = [
                    "Careful on the track limits.",
                    "Keep it between the white lines.",
                    "That one might be invalidated."
                ];
                voiceCoach.queueCoaching(lines[Math.floor(Math.random() * lines.length)], 'normal');
                this.lastOffTrackFired = now;
            }
        });

        // ❤️ Wellness Check (Taking your time?)
        // This runs on a slower loop or throttled frames
        setInterval(() => {
            this._performWellnessCheck();
        }, 10000); // Check every 10s
    }

    _performWellnessCheck() {
        const ctx = SessionEngine.getContext();
        const now = Date.now();

        if (!ctx.live.onTrack || ctx.live.inPits) return;

        // --- 1. Frustration Detection (Rapid Incidents) ---
        // Check if we've had 3+ incidents in the last 2 minutes
        // (This would require incident timestamps, for now we approximate with cooldowns)
        if (ctx.flags.incidentCount > 0 && ctx.flags.incidentCount % 4 === 0) {
            // Every 4th incident overall (simple proxy for accumulation)
            if (now > this.wellnessCheckCooldown) {
                voiceCoach.queueCoaching("That's a few incidents racking up. Deep breath. Reset your focus.", 'concerned');
                this.wellnessCheckCooldown = now + 120000; // 2 min cooldown
                return;
            }
        }

        // --- 2. Loss of Flow (Pace Drop) ---
        if (now < this.wellnessCheckCooldown) return;

        const currentLapTime = ctx.lap.currentLapTime;
        const bestLapTime = ctx.lap.bestLap?.lapTime;

        // If lap time > 150% of best, and they are still on track moving slowly
        if (bestLapTime && currentLapTime > bestLapTime * 1.5 && ctx.live.speed < 80 && ctx.live.speed > 10) {
            voiceCoach.queueCoaching("You're looking a bit off the pace. Everything okay with the car?", 'concerned');
            this.wellnessCheckCooldown = now + (300000); // Check again in 5 mins
        }
    }
}

function formatTimeSeconds(ms) {
    const s = (ms / 1000).toFixed(2);
    return `${s} seconds`;
}

module.exports = new VoiceTriggers();
