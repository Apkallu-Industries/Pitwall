import { flowchartSetupAdvisor } from './intelligence/flowchartSetupAdvisor';
import { setupAdvisor } from './intelligence/setupAdvisor';
import { CornerDiagnostic } from './intelligence/types';
import { parameterToToken } from './intelligence/setupCapabilities';

// ... (keep types as they are)

export type DriverFeedbackIssueType =
    | 'Understeer' | 'Mid-corner push' | 'Power-on understeer'
    | 'Oversteer' | 'Snap oversteer' | 'Lift-off oversteer'
    | 'Braking instability' | 'Traction loss' | 'Unknown';

export type DriverFeedbackSeverity = 'Slight' | 'Moderate' | 'Massive' | 'Undriveable';

export type DriverFeedbackPhase =
    | 'Corner entry' | 'Mid-corner (apex)' | 'Corner exit'
    | 'Braking zone' | 'Under acceleration' | 'General';

export type DriverFeedbackThrottleState =
    | 'Off throttle' | 'Trailing throttle' | 'Partial throttle'
    | 'Full throttle' | 'On brakes' | 'Unknown';

export type ProblemSelection = {
    issueType: DriverFeedbackIssueType;
    severity: DriverFeedbackSeverity;
    phase: DriverFeedbackPhase;
    throttleState: DriverFeedbackThrottleState;
    cornerType?: 'left' | 'right' | 'both';
};


export type AnalyzeRequest = {
    setupFile?: any; // Parsed setup content
    problemSelection?: ProblemSelection;
    telemetry?: any[]; // Telemetry packets
    mode?: 'deterministic' | 'llm' | 'auto' | 'fallback';
    phaserToPhase?: (phaserName: string) => string; // Game-specific mapping
    userContext?: {
        track?: string;
        weather?: string;
        carModel?: string;
        driverSkill?: string;
    };
};

export type Suggestion = {
    id: string;
    parameter: string;
    currentValue: string;
    newValue: string;
    confidence: number; // 0-1
    reasons: string[];
    flags?: string[]; // e.g., 'safety', 'experimental'
    coaching?: string; // short coaching tip
    category?: string;
};

export type AnalysisResult = {
    summary: string;
    suggestions: Suggestion[];
    governanceMode: string; // The mode that produced the result
};

class AIOrchestrator {
    /**
     * Main analysis entry point
     */
    async analyze(request: AnalyzeRequest): Promise<AnalysisResult> {
        const mode = request.mode || 'auto';
        console.log(`[aiOrchestrator] Analyzing in ${mode} mode`);

        if (mode === 'deterministic') {
            return this.runDeterministicFlow(request);
        } else if (mode === 'llm') {
            return this.runLLMFlow(request);
        } else {
            // Auto / Fallback logic
            return this.runHybridFlow(request);
        }
    }


    private async runDeterministicFlow(request: AnalyzeRequest): Promise<AnalysisResult> {
        // 1. Convert problem selection to a "General" diagnostic if no telemetry
        const diagnostics: CornerDiagnostic[] = [];

        if (request.problemSelection && request.problemSelection.issueType !== 'Unknown') {
            const symptomMap: Record<string, any> = {
                'Understeer': 'understeer',
                'Oversteer': 'oversteer',
                'Braking instability': 'braking_instability',
                'Traction loss': 'traction_loss'
            };

            const phaseMap: Record<string, any> = {
                'Corner entry': 'entry',
                'Mid-corner (apex)': 'apex',
                'Corner exit': 'exit'
            };

            diagnostics.push({
                cornerNumber: 0,
                cornerType: request.problemSelection.cornerType === 'left' ? 'left' : request.problemSelection.cornerType === 'right' ? 'right' : 'left',
                phase: phaseMap[request.problemSelection.phase] || 'entry',
                symptom: symptomMap[request.problemSelection.issueType] || 'understeer',
                confidence: 1.0
            });
        }

        // 2. Run flowchart advisor
        const flowchartRecs = flowchartSetupAdvisor.analyzeCorners(diagnostics);

        // 3. Run general setup advisor for broader rules
        const generalAnalysis = await setupAdvisor.analyzeSetup({
            setupContent: '',
            parsedSetup: request.setupFile,
            problem: request.problemSelection?.issueType || '',
            track: request.userContext?.track || '',
            car: request.userContext?.carModel || ''
        });

        // 4. Merge results
        const combinedSuggestions: Suggestion[] = [];
        const seenTokens = new Set<string>();

        flowchartRecs.forEach((r, i) => {
            const token = parameterToToken(r.parameter);
            seenTokens.add(token);

            combinedSuggestions.push({
                id: `flow-${i}`,
                parameter: r.parameter,
                currentValue: r.currentValue,
                newValue: r.newValue,
                confidence: r.confidence === 'High' ? 0.9 : r.confidence === 'Medium' ? 0.7 : 0.4,
                reasons: [r.reason],
                coaching: r.coaching,
                category: r.category
            });
        });

        generalAnalysis.recommendations.forEach((r, i) => {
            const token = parameterToToken(r.parameter);
            if (!seenTokens.has(token)) {
                seenTokens.add(token);
                combinedSuggestions.push({
                    id: `gen-${i}`,
                    parameter: r.parameter,
                    currentValue: r.currentValue,
                    newValue: r.newValue,
                    confidence: r.confidence === 'High' ? 0.8 : r.confidence === 'Medium' ? 0.6 : 0.3,
                    reasons: [r.reason],
                    category: r.category
                });
            }
        });

        return {
            summary: "Expert deterministic analysis based on flowchart and engineering rules.",
            suggestions: combinedSuggestions,
            governanceMode: 'deterministic'
        };
    }

    private async runLLMFlow(request: AnalyzeRequest): Promise<AnalysisResult> {
        const endpoint = 'http://localhost:1234/v1/chat/completions';

        // 1. Build the prompt with LMU telemetry context
        const context = this.buildTelemetryContext(request);
        const systemPrompt = `You are the Sovereign AI Racing Coach, an expert in vehicle dynamics and ERS management for Le Mans Ultimate.
Analyze the provided telemetry data and setup. Provide 2-3 specific, high-confidence engineering recommendations.
Be concise. Use racing terminology (e.g., 'rake', 'recovery rate', 'ride height').
Format your response as valid JSON with "summary" (string) and "suggestions" (array of Suggestion objects).`;

        const userPrompt = `Telemetry Context: ${JSON.stringify(context)}
Driver Problem: ${request.problemSelection?.issueType || 'Performance optimization'} at ${request.problemSelection?.phase || 'General'}
User Goal: Improve hybrid energy utilization and aero stability.`;

        try {
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model: 'lmstudio-community/meta-llama-3-8b-instruct', // Or whatever is loaded
                    messages: [
                        { role: 'system', content: systemPrompt },
                        { role: 'user', content: userPrompt }
                    ],
                    temperature: 0.1,
                    response_format: { type: "json_object" }
                })
            });

            if (!response.ok) throw new Error(`LM Studio error: ${response.statusText}`);

            const data = await response.json();
            const result = JSON.parse(data.choices[0].message.content);

            return {
                summary: result.summary || "AI Coaching analysis complete.",
                suggestions: result.suggestions || [],
                governanceMode: 'llm'
            };
        } catch (err) {
            console.error('[aiOrchestrator] LLM Flow failed:', (err as Error).message);
            return {
                summary: "AI Coach is currently offline (Check LM Studio status at localhost:1234). Falling back to expert rules.",
                suggestions: [],
                governanceMode: 'fallback'
            };
        }
    }

    private buildTelemetryContext(request: AnalyzeRequest) {
        if (!request.telemetry || request.telemetry.length === 0) return {};

        const latest = request.telemetry[request.telemetry.length - 1];
        const sample = latest.sample || {};

        return {
            car: request.userContext?.carModel,
            track: request.userContext?.track,
            speed: sample.speedKmh?.toFixed(1),
            gear: sample.gear,
            ersBattery: sample.ersBatteryLevel?.toFixed(1) + '%',
            ersRecovery: sample.ersRecoveryRate?.toFixed(1),
            ersDeploy: sample.ersDeploymentRate?.toFixed(1),
            rideHeight: {
                front: ((sample.rideHeightFL + sample.rideHeightFR) / 2).toFixed(1) + 'mm',
                rear: ((sample.rideHeightRL + sample.rideHeightRR) / 2).toFixed(1) + 'mm'
            },
            rake: (sample.rideHeightRL + sample.rideHeightRR - sample.rideHeightFL - sample.rideHeightFR).toFixed(2)
        };
    }

    private async runHybridFlow(request: AnalyzeRequest): Promise<AnalysisResult> {
        const deterministic = await this.runDeterministicFlow(request);

        if (deterministic.suggestions.length > 0 && request.mode !== 'fallback') {
            return deterministic;
        }

        return this.runLLMFlow(request);
    }

    /**
     * Adapter: Translates archived complex structure to current model
     */
    adaptArchivedProblem(archivedData: any): ProblemSelection {
        return {
            issueType: archivedData.issueType || 'Unknown',
            severity: archivedData.severity || 'Medium',
            phase: archivedData.phase || 'General',
            throttleState: archivedData.throttleState || 'Partial'
        };
    }
}

export const aiOrchestrator = new AIOrchestrator();
