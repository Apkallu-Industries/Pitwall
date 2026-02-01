// ACC-specific corner phase mapping.
// Encodes the relationship between ACC telemetry phasers and setup analysis phases.

export const ACC_PHASER_TO_PHASE = {
    'Entry': 'Corner entry',
    'Mid': 'Mid-corner (apex)',
    'Exit': 'Corner exit',
    'Braking': 'Braking zone',
    'Traction': 'Under acceleration',
} as const;

export type ACCPhaserKey = keyof typeof ACC_PHASER_TO_PHASE;
export type ACCPhase = (typeof ACC_PHASER_TO_PHASE)[ACCPhaserKey];

/**
 * Maps an ACC phaser name to a deterministic setup phase.
 */
export function mapACCPhaserToPhase(phaser: string): string {
    const normalized = phaser.charAt(0).toUpperCase() + phaser.slice(1).toLowerCase();
    const phase = ACC_PHASER_TO_PHASE[normalized as ACCPhaserKey];

    if (!phase) {
        console.warn(`[ACC Mapping] Unknown ACC phaser: ${phaser}. Defaulting to 'General'.`);
        return 'General';
    }

    return phase;
}

export default mapACCPhaserToPhase;
