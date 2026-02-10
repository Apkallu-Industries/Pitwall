/**
 * PlaybookEngine - The "Strategist"
 * 
 * Matches driver DNA and Handling signatures to prescriptive "Recipes" (Playbooks).
 * Turns raw analysis into a unified plan of action.
 */

const fs = require('fs');
const path = require('path');

const backendEmitter = require('./backendEmitter.cjs');

class PlaybookEngine {
    constructor() {
        this.playbooks = [];
        this._loadRegistry();
    }

    _loadRegistry() {
        try {
            const registryPath = path.join(__dirname, 'mappings', 'playbook-registry.json');
            const racecraftPath = path.join(__dirname, 'mappings', 'racecraft-playbooks.json');
            
            if (fs.existsSync(registryPath)) {
                this.playbooks = JSON.parse(fs.readFileSync(registryPath, 'utf8')).playbooks;
            }
            if (fs.existsSync(racecraftPath)) {
                const racePlaybooks = JSON.parse(fs.readFileSync(racecraftPath, 'utf8')).playbooks;
                this.playbooks = [...this.playbooks, ...racePlaybooks];
            }
            
            console.log(`[PlaybookEngine] Loaded ${this.playbooks.length} playbooks (Standard + Racecraft).`);
        } catch (e) {
            console.error('[PlaybookEngine] Failed to load registry:', e.message);
        }
    }

    /**
     * Match current state to a playbook
     * @param {Object} driverStyle - { style, confidence, traits }
     * @param {Object} setupResult - { classification, diagnostics }
     * @param {Object} racecraftState - { classification, pressure }
     * @returns {Object|null} Selected playbook recipe
     */
    match(driverStyle, setupResult, racecraftState) {
        if (!driverStyle || !setupResult) return null;

        const matches = this.playbooks.filter(playbook => {
            const c = playbook.criteria;
            
            if (c.confidence && driverStyle.confidence < c.confidence) return false;
            
            // Core Identity Match
            if (c.style && c.style !== driverStyle.style) return false;
            if (c.handling && c.handling !== setupResult.classification) return false;
            
            // Tactics Match (Generation 2 Phase 10)
            if (c.racecraftState && (!racecraftState || c.racecraftState !== racecraftState.classification)) return false;
            if (c.pressure && (!racecraftState || c.pressure !== racecraftState.pressure)) return false;
            
            return true;
        });

        const playbook = matches.length > 0 ? matches[0] : null;
        if (playbook) {
            console.log(`[PlaybookEngine] Strategy Selected: ${playbook.id} (${playbook.recipe.strategy})`);
            backendEmitter.emit('analysis:playbookMatched', playbook);
        }
        return playbook;
    }

    init() {
        backendEmitter.on('analysis:setupResult', (setupResult) => {
            const SessionEngine = require('./SessionEngine.cjs');
            const ctx = SessionEngine.getContext();
            const driverStyle = ctx.driver.style;
            const racecraftState = ctx.driver.racecraftState; // Will be added in next step

            this.match(driverStyle, setupResult, racecraftState);
        });
        console.log('[PlaybookEngine] Initialized and listening for tactical signatures.');
    }
}

module.exports = new PlaybookEngine();
