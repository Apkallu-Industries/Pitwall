// LMU-specific corner phase mapping.
// Encodes the relationship between LMU telemetry phasers and setup analysis phases.

export const LMU_PHASER_TO_PHASE = {
    'Entry': 'Corner entry',
    'Mid': 'Mid-corner (apex)',
    'Exit': 'Corner exit',
    'Braking': 'Braking zone',
    'Traction': 'Under acceleration',
} as const;

export type LMUPhaserKey = keyof typeof LMU_PHASER_TO_PHASE;
export type LMUPhase = (typeof LMU_PHASER_TO_PHASE)[LMUPhaserKey];

/**
 * Maps an LMU phaser name to a deterministic setup phase.
 */
export function mapLMUPhaserToPhase(phaser: string): string {
    const normalized = phaser.charAt(0).toUpperCase() + phaser.slice(1).toLowerCase();
    const phase = LMU_PHASER_TO_PHASE[normalized as LMUPhaserKey];

    if (!phase) {
        console.warn(`[LMU Mapping] Unknown LMU phaser: ${phaser}. Defaulting to 'General'.`);
        return 'General';
    }

    return phase;
}

export default mapLMUPhaserToPhase;
