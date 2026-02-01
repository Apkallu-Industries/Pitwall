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
            'SET_PIT_FUEL',
            'SET_PIT_TIRES',
            'SET_PIT_EXTRAS',
            'CLEAR_PIT_COMMANDS',
            'EXECUTE_PITSTOP',
            'OPEN_MFD'
        ],
        actuator: 'hybrid', // Hybrid: SDK for commands, AHK for BB navigation
        uiNavigationRequired: false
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
