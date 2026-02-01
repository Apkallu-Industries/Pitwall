/**
 * WidgetOffsets.js — The Offset Canon
 * 
 * Cathedral Law: All iRacing widgets must read from frame[OFFSETS.xxx].
 * No nested structures. No widget-defined offsets. Single source of truth.
 */

export const OFFSETS = {
    // Core vehicle dynamics
    // 🏷️ Pinned to Golden Seal Registry
    speed: 'core_speed',
    rpm: 'core_rpm',
    gear: 'core_gear',
    throttle: 'input_throttle',
    brake: 'input_brake',
    clutch: 'input_clutch',
    steering: 'input_steering',

    lapDistPct: 'anchor_pct',
    delta: 'delta', // Calculated delta
    currentLap: 'anchor_lap',
    currentLapTime: 'time_current',

    onTrack: 'state_on_track',
    inPits: 'state_in_pits',
    isReplay: 'state_is_replay',

    fuelLevel: 'fuel_liters',
    latAccel: 'g_lat',
    longAccel: 'g_long',
    vertAccel: 'g_vert',
    tyreTempLF: 'tyre_temp_lf',
    tyreTempRF: 'tyre_temp_rf',
    tyreTempLR: 'tyre_temp_lr',
    tyreTempRR: 'tyre_temp_rr',
};

export default OFFSETS;
