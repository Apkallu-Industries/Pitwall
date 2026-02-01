// backend/services/PitCrewOrchestrator.cjs
// Multi-model routing and role management
// Part of the Pit Crew System - Gen 4

const PersistenceService = require('../../shared/services/PersistenceService.cjs');

/**
 * Default role assignments (The "Roster")
 */
let currentRoster = {
    advisor: null,      // Deep setup analysis (Setup Engineer)
    coach: null,        // Punchy radio chatter (Race Engineer)
    analyst: null,      // Telemetry data interpretation (Data Analyst)
    powerMode: false    // Whether multi-model routing is active
};

/**
 * Initialize the orchestrator
 */
async function init() {
    // Single-model mode: no roster load, no DB dependency
    currentRoster = { ...currentRoster, powerMode: false, advisor: null, coach: null, analyst: null };
    console.log('[PitCrewOrchestrator] Single-model mode enabled.');
}

/**
 * Get the current roster
 */
function getRoster() {
    return currentRoster;
}

/**
 * Set and persist the roster
 */
async function setRoster(roster) {
    currentRoster = { ...currentRoster, ...roster };
    try {
        await PersistenceService.set('pitcrew_roster', currentRoster);
        return { success: true };
    } catch (e) {
        return { success: false, error: e.message };
    }
}

const buildLMContext = require('./buildLMContext.cjs');

/**
 * Route a task to the appropriate model based on role
 * Falls back to default model if role not assigned
 */
async function routeTask(role, fallbackModelId) {
    if (!currentRoster.powerMode) return fallbackModelId;

    const assigned = currentRoster[role];
    if (assigned) {
        console.log(`[PitCrewOrchestrator] Routing ${role} task to ${assigned}`);
        return assigned;
    }

    return fallbackModelId;
}

/**
 * Get the setup advice context for a specific sim
 * @param {Object} ctx - The session context
 * @param {string} simId - The simulator ID
 * @returns {Object} - Formatted context for Setup Engineer
 */
function getSetupAdviceContext(ctx, simId) {
    return {
        prompt: buildLMContext.buildSystemPrompt(ctx, 'setup', simId),
        context: buildLMContext.formatContextForPrompt(ctx, simId)
    };
}

module.exports = {
    init,
    getRoster,
    setRoster,
    routeTask,
    getSetupAdviceContext
};
