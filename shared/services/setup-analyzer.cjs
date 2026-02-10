/**
 * Setup Analyzer 2.0
 * Professional-grade mechanical diagnostics based on semantic signals and tyre thermal patterns.
 */

const fs = require('fs');
const path = require('path');
const backendEmitter = require('./backendEmitter.cjs');

class SetupAnalyzer {
    constructor() {
        this.rules = [];
        this._loadRules();
    }

    _loadRules() {
        try {
            const rulesPath = path.join(__dirname, 'mappings', 'setup-rules.json');
            if (fs.existsSync(rulesPath)) {
                this.rules = JSON.parse(fs.readFileSync(rulesPath, 'utf8')).rules;
                console.log(`[SetupAnalyzer] Loaded ${this.rules.length} diagnostic rules.`);
            }
        } catch (e) {
            console.error('[SetupAnalyzer] Failed to load rules:', e.message);
        }
    }

    /**
     * Analyze a completed lap and generate SetupAnalysisResult
     */
    analyzeLap(lapEvent) {
        if (!lapEvent) return null;

        const SessionEngine = require('./SessionEngine.cjs');
        const ctx = SessionEngine.getContext();
        const signals = ctx.signals;

        if (!signals) {
            console.warn('[SetupAnalyzer] No signals available for analysis.');
            return null;
        }

        const diagnostics = this._runDiagnostics(signals);
        
        const result = {
            source: 'iracing',
            lapNumber: lapEvent.lapNumber,
            lapTime: lapEvent.lapTimeSeconds,
            classification: this._classifyHandling(diagnostics),
            diagnostics,
            setupFocusAreas: this._mapDiagnosticsToFocus(diagnostics),
            analyzedAt: Date.now()
        };

        console.log(`[SetupAnalyzer] Lap ${lapEvent.lapNumber} analysis complete. Found ${diagnostics.length} issues.`);
        
        // Emit for downstream consumers (UI, AI Advisor)
        backendEmitter.emit('analysis:setupResult', result);
        
        return result;
    }

    _runDiagnostics(signals) {
        const diagnostics = [];

        for (const rule of this.rules) {
            if (this._matchRule(rule.condition, signals)) {
                diagnostics.push({
                    id: rule.id,
                    category: rule.category,
                    observation: rule.observation,
                    advice: rule.advice,
                    priority: rule.priority
                });
            }
        }

        return diagnostics;
    }

    _matchRule(condition, signals) {
        try {
            // Helper for tyre zones (since they are nested)
            const tyre = signals.tyres?.LF; // Default for simple rules, or use side-specific logic
            const evalFn = new Function('signals', 'tyre', `return (${condition});`);
            return evalFn(signals, tyre);
        } catch (e) {
            return false;
        }
    }

    _classifyHandling(diagnostics) {
        const categories = diagnostics.map(d => d.id);
        if (categories.includes('understeer_entry')) return 'understeer';
        if (categories.includes('over_rotation_rear')) return 'oversteer';
        if (diagnostics.some(d => d.category === 'Tyres')) return 'thermal_imbalance';
        return 'neutral';
    }

    _mapDiagnosticsToFocus(diagnostics) {
        return diagnostics.map(d => ({
            area: d.category,
            severity: d.priority === 1 ? 'high' : (d.priority === 2 ? 'medium' : 'low'),
            suggestion: d.advice,
            reason: d.observation
        }));
    }

    init() {
        backendEmitter.on('telemetry:lapCompleted', (lapEvent) => {
            try {
                this.analyzeLap(lapEvent);
            } catch (e) {
                console.error('[SetupAnalyzer] Error analyzing lap:', e.message);
            }
        });
        console.log('[SetupAnalyzer] Initialized and listening for lap events');
    }
}

module.exports = new SetupAnalyzer();
