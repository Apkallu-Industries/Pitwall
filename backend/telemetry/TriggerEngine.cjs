/**
 * TriggerEngine - The Real-Time Pattern Matcher
 * 
 * High-frequency evaluator that matches telemetry frames against 
 * predefined signatures. Includes cooldown management and priority handling.
 */

const fs = require('fs');
const path = require('path');

class TriggerEngine {
    constructor() {
        this.triggers = [];
        this.lastFired = {}; // { triggerId: timestamp }
        this.prevSignals = null;
        
        this._loadTriggers();
    }

    _loadTriggers() {
        try {
            const triggerPath = path.join(__dirname, 'mappings', 'voice-coach-triggers.json');
            if (fs.existsSync(triggerPath)) {
                this.triggers = JSON.parse(fs.readFileSync(triggerPath, 'utf8')).triggers;
                console.log(`[TriggerEngine] Loaded ${this.triggers.length} triggers.`);
            }
        } catch (e) {
            console.error('[TriggerEngine] Failed to load triggers:', e.message);
        }
    }

    /**
     * Evaluate a frame of signals against all triggers
     * @param {Object} signals - Current categorized signals
     * @returns {Array} List of fired triggers
     */
    evaluate(signals) {
        if (!signals || !this.triggers.length) return [];
        
        const now = Date.now();
        const fired = [];

        for (const trigger of this.triggers) {
            // 1. Check cooldown
            const lastTime = this.lastFired[trigger.id] || 0;
            if (now - lastTime < trigger.cooldown) continue;

            // 2. Evaluate condition
            if (this._matchCondition(trigger.condition, signals, this.prevSignals)) {
                this.lastFired[trigger.id] = now;
                
                // Pick a random line from the available ones
                const line = trigger.lines[Math.floor(Math.random() * trigger.lines.length)];
                
                fired.push({
                    id: trigger.id,
                    priority: trigger.priority,
                    text: line
                });
            }
        }

        this.prevSignals = JSON.parse(JSON.stringify(signals));
        return fired;
    }

    /**
     * Safe(ish) evaluator for signal conditions
     */
    _matchCondition(condition, signals, prev) {
        try {
            // Create a function that has signals and prev in scope
            // We use 'prev || signals' to avoid errors on the first frame
            const evalFn = new Function('signals', 'prev', `return (${condition});`);
            return evalFn(signals, prev || signals);
        } catch (e) {
            // Silent error to prevent telemetry loop crashes
            return false;
        }
    }
}

module.exports = new TriggerEngine();
