// backend/automation/CapabilityManifest.cjs
// Cathedral Sim Capability Manifest (SCM)
// Defines the automation capabilities for each supported simulator

const Capabilities = {
    acc: {
        supportedCommands: [
            'SET_PIT_FUEL',
            'SET_PIT_TYRES',
            'TOGGLE_REPAIRS',
            'OPEN_MFD',
            'CLOSE_MFD',
            'EXECUTE_PITSTOP'
        ],
        actuator: 'ahk',
        uiNavigationRequired: true
    },
    iracing: {
        supportedCommands: [
            // === BLACK BOX NAVIGATION ===
            'OPEN_BLACK_BOX',       // Open specific BB page by name/number
            'CLOSE_BLACK_BOX',      // Close BB (Escape)
            'BB_NAVIGATE',          // Arrow key navigation within BB
            'BB_ADJUST',            // Adjust values with +/-
            'BB_SELECT',            // Select/confirm (Enter)
            'BB_TOGGLE',            // Toggle checkbox/option (Space)
            
            // === FUEL PAGE (F10) ===
            'SET_PIT_FUEL',         // Set fuel amount via chat macro
            'SET_AUTO_FUEL',        // Toggle auto-fuel calculation
            'CLEAR_PIT_COMMANDS',   // Clear all pit commands
            
            // === TIRE PAGE (F11) ===
            'SET_PIT_TIRES',        // Set tires to change (all/none/specific)
            'CLEAR_TIRES',          // Clear all tire change flags
            'SET_TIRE_PRESSURE',    // Set pressure for specific corner
            'SET_COMPOUND',         // Set tire compound
            
            // === PIT-STOP ADJUSTMENTS (F5) ===
            'SET_FRONT_ARB',        // Adjust front anti-roll bar
            'SET_REAR_ARB',         // Adjust rear anti-roll bar
            'SET_REAR_WING',        // Adjust rear wing angle
            
            // === IN-CAR ADJUSTMENTS (F6) ===
            'SET_BRAKE_BIAS',       // Adjust brake bias
            'SET_TC',               // Adjust traction control
            'SET_THROTTLE_MAP',     // Adjust throttle map
            'SET_ABS',              // Adjust ABS level
            'SET_DISPLAY_PAGE',     // Change steering wheel display
            
            // === EXTRAS ===
            'SET_WINDSHIELD',       // Request windshield tearoff
            'SET_FAST_REPAIR',      // Toggle fast repair
            'SET_RADIO_CHANNEL',    // Change radio channel
            
            // === LEGACY/COMPAT ===
            'SET_PIT_EXTRAS',       // Legacy extras command
            'EXECUTE_PITSTOP',      // Confirm/execute pit
            'OPEN_MFD'              // Legacy alias for OPEN_BLACK_BOX
        ],
        actuator: 'ahk', // AHK for all BB navigation and chat macros
        uiNavigationRequired: true,
        // Command parameter schemas for LLM integration
        commandSchemas: {
            OPEN_BLACK_BOX: {
                params: { page: 'string|number' },
                description: 'Open a black box page. page can be F1-F11, 1-11, or name like "fuel", "tires", "pitstop", "incar"'
            },
            SET_PIT_FUEL: {
                params: { liters: 'number' },
                description: 'Set pit fuel amount in liters'
            },
            SET_TIRE_PRESSURE: {
                params: { corner: 'string', psi: 'number' },
                description: 'Set tire pressure. corner: "lf", "rf", "lr", "rr"'
            },
            SET_BRAKE_BIAS: {
                params: { percent: 'number' },
                description: 'Set brake bias percentage (front)'
            },
            SET_TC: {
                params: { level: 'number' },
                description: 'Set traction control level (0-10 typically)'
            },
            SET_FRONT_ARB: {
                params: { setting: 'number' },
                description: 'Set front anti-roll bar stiffness'
            },
            SET_REAR_ARB: {
                params: { setting: 'number' },
                description: 'Set rear anti-roll bar stiffness'
            },
            SET_REAR_WING: {
                params: { angle: 'number' },
                description: 'Set rear wing angle'
            }
        }
    },
    pmr: {
        supportedCommands: [
            'SET_PIT_FUEL'
        ],
        actuator: 'memory',
        uiNavigationRequired: false
    },
    acevo: {
        supportedCommands: [
            'SET_PIT_FUEL',
            'OPEN_MFD',
            'CLOSE_MFD'
        ],
        actuator: 'memory',
        uiNavigationRequired: false
    }
};

/**
 * Check if a sim supports a specific command
 */
function supportsCommand(simId, command) {
    const sim = Capabilities[simId];
    if (!sim) return false;
    return sim.supportedCommands.includes(command);
}

module.exports = {
    Capabilities,
    supportsCommand
};
