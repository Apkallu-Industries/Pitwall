// src/telemetry/normalizers/tyreIndexMap.cjs
/**
 * Unified Tyre and Wheel Indexing.
 * Standardizes index mapping across all simulations.
 * 
 * Internal Standard:
 * 0: Front Left (FL)
 * 1: Front Right (FR)
 * 2: Rear Left (RL)
 * 3: Rear Right (RR)
 */

const TYRE_INDEX = {
    FL: 0,
    FR: 1,
    RL: 2,
    RR: 3
};

const SIM_TYRE_MAPS = {
    // R3E: r3e_tire_index_enum
    r3e: {
        0: TYRE_INDEX.FL,
        1: TYRE_INDEX.FR,
        2: TYRE_INDEX.RL,
        3: TYRE_INDEX.RR
    },
    // AMS2: TYRE_FRONT_LEFT = 0, etc.
    ams2: {
        0: TYRE_INDEX.FL,
        1: TYRE_INDEX.FR,
        2: TYRE_INDEX.RL,
        3: TYRE_INDEX.RR
    },
    // RF2: rF2WheelIndex
    rf2: {
        0: TYRE_INDEX.FL,
        1: TYRE_INDEX.FR,
        2: TYRE_INDEX.RL,
        3: TYRE_INDEX.RR
    },
    // ACC: Standard array [FL, FR, RL, RR]
    acc: {
        0: TYRE_INDEX.FL,
        1: TYRE_INDEX.FR,
        2: TYRE_INDEX.RL,
        3: TYRE_INDEX.RR
    }
};

/**
 * Returns the internal index for a given sim-specific tyre index.
 */
function getInternalIndex(gameId, simIndex) {
    if (SIM_TYRE_MAPS[gameId] && SIM_TYRE_MAPS[gameId][simIndex] !== undefined) {
        return SIM_TYRE_MAPS[gameId][simIndex];
    }
    return simIndex; // Fallback to identity
}

module.exports = { TYRE_INDEX, getInternalIndex };
