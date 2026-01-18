// src/telemetry/normalizers/flagMap.cjs
/**
 * Unified Race Flags and Session States.
 * Extracted and normalized from legacy multi-sim adapters.
 */

const FLAG_TYPES = {
    NONE: 0,
    GREEN: 1,
    BLUE: 2,
    YELLOW: 3,
    DOUBLE_YELLOW: 4,
    WHITE: 5,
    RED: 6,
    BLACK: 7,
    BLACK_WHITE: 8,
    BLACK_ORANGE: 9,
    CHEQUERED: 10
};

const SESSION_PHASES = {
    UNKNOWN: 0,
    GARAGE: 1,
    GRID: 2,
    FORMATION: 3,
    START_COUNTDOWN: 4,
    GREEN: 5,
    FULL_COURSE_YELLOW: 6,
    STOPPED: 7,
    FINISHED: 8,
    PAUSED: 9
};

const PIT_STATES = {
    NONE: 0,
    REQUEST: 1,
    ENTERING: 2,
    IN_PIT: 3,
    EXITING: 4,
    IN_GARAGE: 5
};

const SIM_FLAG_MAPS = {
    r3e: {
        0: FLAG_TYPES.NONE,
        1: FLAG_TYPES.GREEN,
        2: FLAG_TYPES.BLUE,
        3: FLAG_TYPES.YELLOW,
        4: FLAG_TYPES.WHITE,
        5: FLAG_TYPES.BLACK,
        6: FLAG_TYPES.CHEQUERED
    },
    ams2: {
        0: FLAG_TYPES.NONE,
        1: FLAG_TYPES.GREEN,
        2: FLAG_TYPES.BLUE,
        3: FLAG_TYPES.WHITE, // SLOW_CAR
        4: FLAG_TYPES.WHITE, // FINAL_LAP
        5: FLAG_TYPES.RED,
        6: FLAG_TYPES.YELLOW,
        7: FLAG_TYPES.DOUBLE_YELLOW,
        8: FLAG_TYPES.BLACK_WHITE,
        9: FLAG_TYPES.BLACK_ORANGE,
        10: FLAG_TYPES.BLACK,
        11: FLAG_TYPES.CHEQUERED
    },
    acc: {
        0: FLAG_TYPES.NONE,
        1: FLAG_TYPES.BLUE,
        2: FLAG_TYPES.YELLOW,
        3: FLAG_TYPES.WHITE,
        4: FLAG_TYPES.GREEN,
        5: FLAG_TYPES.CHEQUERED,
        6: FLAG_TYPES.RED,
        7: FLAG_TYPES.BLACK,
        8: FLAG_TYPES.BLACK_WHITE,
        9: FLAG_TYPES.BLACK_ORANGE
    },
    rf2: {
        0: FLAG_TYPES.NONE, // No flag
        1: FLAG_TYPES.YELLOW,
        2: FLAG_TYPES.BLUE,
        // rF2 flags are often bitmasks or phase dependent
    }
};

const SIM_PIT_MAPS = {
    ams2: {
        0: PIT_STATES.NONE,
        1: PIT_STATES.ENTERING,
        2: PIT_STATES.IN_PIT,
        3: PIT_STATES.EXITING,
        4: PIT_STATES.IN_GARAGE,
        5: PIT_STATES.EXITING // Driving out of garage
    },
    r3e: {
        0: PIT_STATES.NONE,
        1: PIT_STATES.ENTERING,
        2: PIT_STATES.IN_PIT,
        3: PIT_STATES.EXITING
    }
};

module.exports = { FLAG_TYPES, SESSION_PHASES, PIT_STATES, SIM_FLAG_MAPS, SIM_PIT_MAPS };
