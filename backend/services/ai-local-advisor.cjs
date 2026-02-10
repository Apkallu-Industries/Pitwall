/**
 * AI Local Advisor
 * LM Studio integration with 72-hour non-repetition guardrails
 */

const backendEmitter = require('../../shared/services/backendEmitter.cjs');
const nrv = require('./nonRepetitionVault.cjs');
const { buildLMContext, buildSystemPrompt: buildAISystemPrompt } = require('./buildLMContext.cjs');
const { normalizeLapForLM } = require('./lap-normalizer.cjs');
const persistenceService = require('../../shared/services/PersistenceService.cjs');

// LM Studio configuration
// LM Studio Native API: /api/v1/chat
// OpenAI Compatible: /v1/chat/completions
let LM_STUDIO_BASE_URL = 'http://127.0.0.1:1234';
let LM_STUDIO_ENDPOINTS = [
    `${LM_STUDIO_BASE_URL}/v1/chat/completions`
];

const fs = require('fs');
const path = require('path');
const os = require('os');
const { enrichModelList } = require('./ModelRegistry.cjs');
// Orchestrator required lazily to avoid circular dependency

/**
 * Configure the AI Advisor
 */
function configure(config = {}) {
    if (config.apiUrl) {
        // Strip any trailing path like /v1 or /api/v1 to get clean base URL
        LM_STUDIO_BASE_URL = config.apiUrl.replace(/\/(api\/)?v1\/?$/, '').replace(/\/$/, '');
        // Update endpoints - try native first, then OpenAI-compatible
        LM_STUDIO_ENDPOINTS = [
            `${LM_STUDIO_BASE_URL}/v1/chat/completions`
        ];
        console.log(`[AIAdvisor] Configured API URL: ${LM_STUDIO_BASE_URL}`);
    }
}

/**
 * Query LM Studio API for loaded models
 * Updated for LM Studio 0.4.0+ Native API
 */
async function getLmStudioModelsFromApi() {
    try {
        // Try Native v1 API first
        const res = await fetch(`${LM_STUDIO_BASE_URL}/api/v1/models`);
        if (res.ok) {
            const data = await res.json();
            return data.data || [];
        }
        
        // Fallback to OpenAI Compatible API
        const fallbackRes = await fetch(`${LM_STUDIO_BASE_URL}/v1/models`);
        if (fallbackRes.ok) {
            const data = await fallbackRes.json();
            return data.data || [];
        }
        
        return [];
    } catch {
        return [];
    }
}

/**
 * Scan LM Studio local cache for models
 */
function getLmStudioCacheModels() {
    // Standard LM Studio cache path on Windows
    const cacheDir = path.join(os.homedir(), '.cache', 'lm-studio', 'models');
    if (!fs.existsSync(cacheDir)) return [];

    try {
        const models = [];
        const authors = fs.readdirSync(cacheDir)
            .filter(name => fs.statSync(path.join(cacheDir, name)).isDirectory());

        for (const author of authors) {
            const authorPath = path.join(cacheDir, author);
            const modelNames = fs.readdirSync(authorPath)
                .filter(name => fs.statSync(path.join(authorPath, name)).isDirectory());

            for (const modelName of modelNames) {
                models.push({
                    id: `${author}/${modelName}`,
                    author,
                    name: modelName
                });
            }
        }
        return models;
    } catch (e) {
        console.warn(`[AIAdvisor] Error scanning model cache: ${e.message}`);
        return [];
    }
}

/**
 * Get all available models (loaded + cached)
 */
async function getAvailableLocalModels() {
    const apiModels = await getLmStudioModelsFromApi();
    const cacheModels = getLmStudioCacheModels();

    const byId = new Map();
    for (const m of [...apiModels, ...cacheModels]) {
        byId.set(m.id, { id: m.id, ...m });
    }

    return enrichModelList(Array.from(byId.values()));
}

/**
 * Get the currently loaded model ID
 */
async function getActiveModelId() {
    const models = await getLmStudioModelsFromApi();
    return models[0]?.id || null;
}

const DEFAULT_MODEL = 'liquid/lfm2.5-1.2b';
const MAX_RETRY_ATTEMPTS = 3;

/**
 * Call LM Studio and validate response
 */
async function callLMStudio(systemPrompt, userPrompt, attempt = 1, role = 'advisor') {
    const Orchestrator = require('./PitCrewOrchestrator.cjs');
    // Default to lightweight model for coaching to prevent lag
    let targetModel = await Orchestrator.routeTask(role, DEFAULT_MODEL);

    for (const endpoint of LM_STUDIO_ENDPOINTS) {
        try {
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model: targetModel,
                    messages: [
                        { role: 'system', content: systemPrompt },
                        { role: 'user', content: userPrompt }
                    ],
                    temperature: 0.8 + (attempt * 0.1), // Increase temp on retries
                    stream: false
                })
            });

            if (!response.ok) continue;

            const data = await response.json();
            const content = data.choices?.[0]?.message?.content || '';

            // Try to parse JSON from response
            const jsonMatch = content.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                const parsed = JSON.parse(jsonMatch[0]);
                return { success: true, data: parsed, raw: content };
            }

            return { success: true, data: content, raw: content }; // Fallback for voice coach lines

        } catch (e) {
            console.warn(`[AIAdvisor] LM Studio call failed to ${endpoint}: ${e.message}`);
            console.warn(`[AIAdvisor] Check if LM Studio is running and 'Start Server' is ON.`);
        }
    }
    console.error(`[AIAdvisor] All endpoints failed. Base URL: ${LM_STUDIO_BASE_URL}`);
    return { success: false, error: 'All LM Studio endpoints failed' };
}

/**
 * Get comprehensive setup and driving advice
 */
async function getSetupAdvice(ctx) {
    const lmContext = buildLMContext(ctx);
    const systemPrompt = buildAISystemPrompt(ctx, 'setup');
    const userPrompt = `Analyze the current session and provide deep setup + driving advice.
CURRENT DATA:
${JSON.stringify(lmContext, null, 2)}

Provide actionable JSON output.`;

    console.log(`[AIAdvisor] Requesting deep analysis...`);

    for (let attempt = 1; attempt <= MAX_RETRY_ATTEMPTS; attempt++) {
        const result = await callLMStudio(systemPrompt, userPrompt, attempt);
        if (!result.success || typeof result.data !== 'object') {
            console.warn(`[AIAdvisor] Attempt ${attempt} failed or returned non-object: ${result.error || 'Invalid data'}`);
            continue;
        }

        const validation = nrv.validateResponse(result.data);
        if (!validation.valid) {
            console.warn(`[AIAdvisor] Response rejected (duplicate): ${validation.reason}`);
            if (attempt < MAX_RETRY_ATTEMPTS) {
                console.log(`[AIAdvisor] Retrying with higher temperature...`);
                continue;
            }
        }

        nrv.storeResponse(result.data);

        console.log(`[AIAdvisor] ✅ Unique advice generated (attempt ${attempt})`);

        backendEmitter.emit('ai:adviceGenerated', {
            advice: result.data,
            timestamp: Date.now()
        });

        return result.data;
    }
    return null;
}

/**
 * Get a quick, punchy coaching line for voice coach
 * Focused on the last lap or immediate trends
 */
async function getQuickCoachingLine(ctx) {
    const lmContext = buildLMContext(ctx);

    // Special case: Pit Exit Greeting - generate unique encouraging message
    // Special case: Pit Exit Greeting - generate unique encouraging message
    if (ctx._contextHint === 'pit_exit_greeting') {
        const trackName = lmContext.track?.name || 'this track';
        const sessionType = lmContext.session?.type || 'Practice';

        // User-defined strategic goals
        let sessionStrategy = 'Focus on consistency.';
        if (sessionType.toLowerCase().includes('practice')) {
            sessionStrategy = 'DISCOVERY. Explore limits and lines.';
        } else if (sessionType.toLowerCase().includes('qualif')) {
            sessionStrategy = 'POSITION. Find a gap, clean air is key.';
        } else if (sessionType.toLowerCase().includes('race')) {
            sessionStrategy = 'SURVIVAL. Retain position, watch for T1 dive-bombers.';
        }

        const variations = [
            'Emphasize scrubbing the tires to generate heat.',
            'Focus on confident brake warming.',
            'Remind them to be smooth on the cold tires.',
            'Tell them to get their head in the game purely.',
            'Short, punchy command to push immediately.',
            'Calm, steady advice to build rhythm.',
            `Mention a specific overtake opportunity or tire wear tip for ${trackName}.`,
            `Reference a key corner at ${trackName} to focus on.`,
            `Give advice specific to this ${sessionType} strategy: "${sessionStrategy}"`
        ];
        const randomFocus = variations[Math.floor(Math.random() * variations.length)];

        // Precise, short system prompt with strict persona rules
        const systemPrompt = `You are the expert Race Engineer speaking DIRECTLY to the driver (${lmContext.driver?.name || 'Driver'}) on the radio. 
STRICT: One short sentence. No narration. No *actions*. Address them as "You" or by name.`;

        // Stronger instruction in user prompt with DYNAMIC VARIATION
        const userPrompt = `The driver has left the pits at ${trackName}.
Current Session: ${sessionType}
Strategic Goal: ${sessionStrategy}
Current State: Cold Tires, Out Lap.
Goal: Instruct the driver to warm the tires and prepare.
Variation Style: ${randomFocus}
Constraint: ONE SHORT SENTENCE. Spoken text only. Do not repeat instructions.
Response:`;

        const result = await callLMStudio(systemPrompt, userPrompt, 1, 'coach');
        if (result.success) {
            let text = (typeof result.data === 'string' ? result.data : result.raw).trim();
            // Cleanup common small-model artifacts
            text = text.replace(/^["']|["']$/g, '') // Remove quotes
                .replace(/^Race Engineer:/i, '') // Remove role label
                .replace(/^System:/i, '') // Remove system label
                .trim();
            return text;
        }
        return null;
    }

    // Standard lap feedback
    const systemPrompt = `You are the expert Race Engineer speaking DIRECTLY to the driver (${lmContext.driver?.name || 'Driver'}) on the radio.
STRICT: Short feedback. No narration. No third-person. Use "You" or their name.`;

    const userPrompt = `Analysis:
Last Lap: ${lmContext.lastLap?.time}s (Score: ${lmContext.lastLap?.score}/100)
Trend: ${lmContext.laps.map(l => l.score).join(', ')}
Incidents: ${lmContext.lastLap?.incidents || 0}
Coaching Mode: ${lmContext.driver?.coachingMode === 'minimal' ? 'Minimal' : 'Encouraging'}

Task: Provide one short coaching line based on this data.
Constraint: Spoken text only. No intro.
Response:`;

    const result = await callLMStudio(systemPrompt, userPrompt, 1, 'coach');
    if (result.success) {
        let text = (typeof result.data === 'string' ? result.data : result.raw).trim();
        // Cleanup artifacts
        text = text.replace(/^["']|["']$/g, '')
            .replace(/^Race Engineer:/i, '')
            .trim();
        return text;
    }
    return null;
}

/**
 * Initialize on lap completion
 */
function init() {
    // Listen for lap completion from the NEW SessionEngine
    backendEmitter.on('lap:complete', async (lapSummary) => {
        try {
            const SessionEngine = require('../../shared/services/SessionEngine.cjs');
            const ctx = SessionEngine.getContext();

            console.log(`[AIAdvisor] Processing lap ${lapSummary.lapNumber} for advice...`);

            // Deep advice (throttled/context-aware)
            getSetupAdvice(ctx);
        } catch (e) {
            console.error('[AIAdvisor] Error generating advice:', e.message);
        }
    });

    // Offline/normalized lap analysis for LM Studio (raw frames)
    backendEmitter.on('lap:complete:raw', async ({ lapSummary, frames }) => {
        try {
            if (!lapSummary || !Array.isArray(frames) || frames.length === 0) return;

            const SessionEngine = require('../../shared/services/SessionEngine.cjs');
            const ctx = SessionEngine.getContext();
            const lmContext = buildLMContext(ctx, lapSummary.source || 'iracing');

            const normalizedLap = normalizeLapForLM(lapSummary, frames, { maxSamples: 40, stripPosition: true });

            const systemPrompt = `You are a race engineer analyzing a single lap from telemetry.
Output STRICT JSON with keys: summary, strengths, weaknesses, cornerNotes, actionItems.
Use ONLY the provided normalized telemetry. No guesses.`;

            const userPrompt = `Context:\n${JSON.stringify(lmContext)}\n\nLap (sampled):\n${JSON.stringify(normalizedLap)}\n\nTask: Provide concise analysis for offline review.`;

            // Token budget guard — rough estimate: 4 chars per token
            const estTokens = Math.ceil((systemPrompt.length + userPrompt.length) / 4);
            if (estTokens > 3500) {
                console.warn(`[AIAdvisor] Lap analysis prompt too large (~${estTokens} tokens). Skipping.`);
                return;
            }

            const result = await callLMStudio(systemPrompt, userPrompt, 1, 'advisor');
            if (result.success) {
                const analysis = result.data || { raw: result.raw || '' };
                await persistenceService.updateLapAnalysis({
                    driverId: ctx.driver?.driverId?.toString(),
                    sessionId: lapSummary.sessionId,
                    lapNumber: lapSummary.lapNumber,
                    analysis
                });

                backendEmitter.emit('ai:lapAnalysisGenerated', {
                    sessionId: lapSummary.sessionId,
                    lapNumber: lapSummary.lapNumber,
                    analysis
                });
            }
        } catch (e) {
            console.error('[AIAdvisor] Error generating normalized lap analysis:', e.message);
        }
    });

    // Gen 2: Listen for strategy predictions to trigger pit window alerts
    backendEmitter.on('strategy:prediction', async (prediction) => {
        try {
            const SessionEngine = require('../../shared/services/SessionEngine.cjs');
            const ctx = SessionEngine.getContext();

            const currentLap = ctx.lap?.currentLap || 0;
            const windowThreshold = 2; // Notify 2 laps before recommended

            if (prediction.recommendedPitLap > 0 &&
                prediction.recommendedPitLap - currentLap <= windowThreshold &&
                prediction.recommendedPitLap - currentLap >= 0) {

                // Only trigger once per pit window
                if (this._lastWindowAlertLap !== prediction.recommendedPitLap) {
                    console.log(`[AIAdvisor] 🚨 Pit window opening (Recommended: Lap ${prediction.recommendedPitLap})`);

                    // Add temporary hint for deep advice
                    ctx._contextHint = 'pit_window_alert';
                    ctx._prediction = prediction;

                    getQuickCoachingLine(ctx).then(line => {
                        if (line) {
                            backendEmitter.emit('voice:speak', { text: line, priority: 'high' });
                        }
                    });

                    this._lastWindowAlertLap = prediction.recommendedPitLap;
                }
            }
        } catch (e) {
            console.error('[AIAdvisor] Strategy prediction error:', e.message);
        }
    });

    console.log('[AIAdvisor] Initialized - listening for lap completion and strategy windows');
}

/**
 * Get corner-specific coaching line from LLM
 * Used by RealTimeCoach for dynamic, physics-based feedback
 * @param {string} contextPrompt - The corner analysis context
 * @param {string} systemPrompt - The Track Whisper persona
 */
async function getCornerCoachingLine(contextPrompt, systemPrompt) {
    const result = await callLMStudio(systemPrompt, contextPrompt, 1, 'coach');
    
    if (result.success) {
        let text = (typeof result.data === 'string' ? result.data : result.raw).trim();
        // Cleanup artifacts
        text = text.replace(/^["']|["']$/g, '')
            .replace(/^(Track Whisper|Race Engineer|Coach):/i, '')
            .replace(/^\*.*?\*\s*/g, '') // Remove *action* markers
            .trim();
        
        // Validate it's actually coaching (not empty or too long)
        if (text.length > 5 && text.length < 200) {
            return text;
        }
    }
    return null;
}

module.exports = {
    getSetupAdvice,
    getQuickCoachingLine,
    getCornerCoachingLine,
    getAvailableLocalModels,
    getActiveModelId,
    configure,
    init
};