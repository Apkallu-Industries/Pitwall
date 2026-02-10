// iracing-plugin/routes.js
import express from 'express';
import { db, preferences } from './db.js';
import { CUSTOM_CAR_MAP_PATH, loadAndMergeCustomCarMap } from './car-map.js';
import { wss, wssBroadcast, broadcastSettings, broadcastHistory, ttsProcess } from './server.js';
import fs from 'fs';
import { createRequire } from 'module';
import { analyzeIbt } from './ibt-parser.js';

const require = createRequire(import.meta.url);
const { version } = require('./package.json');

export const routes = express.Router();

// --- Middleware for raw body parsing on specific route ---
routes.use('/api/ibt/analyze', express.raw({ type: 'application/octet-stream', limit: '20mb' }));


// --- Health Check / Root Endpoint ---
routes.get('/', (req, res) => {
    res.json({
        status: 'running',
        message: 'Telemetry Symphony Plugin is active.',
        version: version || '3.0.0'
    });
});

// --- Local AI Proxy & Status ---
routes.get('/api/ai/local/status', async (req, res) => {
    const config = preferences.ai_provider_config;
    if (!config || config.provider !== 'ollama' || !config.ollamaUrl) {
        return res.json({ status: 'error', message: 'Local AI provider not configured in plugin preferences.' });
    }
    try {
        const endpoint = new URL('/v1/models', config.ollamaUrl).toString();
        const response = await fetch(endpoint, { signal: AbortSignal.timeout(3000) });
        if (!response.ok) {
            throw new Error(`Server responded with status ${response.status}`);
        }
        res.json({ status: 'connected' });
    } catch (e) {
        let message = e.message || 'An unknown connection error occurred.';
         if (e.name === 'AbortError') {
            message = 'Connection timed out. The server is not responding quickly enough.';
        } else if (e instanceof TypeError && e.message.toLowerCase().includes('failed to fetch')) {
             message = `Network error. Please check the following:\n- Is your LM Studio / Ollama server running?\n- Is the URL "${config.ollamaUrl}" correct and accessible from the plugin?\n- Is a firewall blocking the connection?`;
        }
        res.json({ status: 'error', message });
    }
});

routes.post('/api/ai/proxy', async (req, res) => {
    const config = preferences.ai_provider_config;
    if (!config || config.provider !== 'ollama' || !config.ollamaUrl || !config.ollamaModel) {
        return res.status(500).json({ error: 'Local AI provider not configured in plugin preferences.' });
    }

    const { historyOrPrompt, isJson } = req.body;
    if (!historyOrPrompt) {
        return res.status(400).json({ error: 'Missing historyOrPrompt in request body.' });
    }

    try {
        let messages;
        if (typeof historyOrPrompt === 'string') {
            messages = [{ role: 'user', content: historyOrPrompt }];
        } else {
            messages = historyOrPrompt.map((item) => ({
                role: item.role === 'model' ? 'assistant' : 'user',
                content: item.parts.map(p => p.text).join(''),
            }));
        }

        const body = {
            model: config.ollamaModel,
            messages: messages,
            stream: false,
            temperature: 0.2, // Hardcoded from geminiService
            ...(isJson && { format: "json" }) // Ollama uses `format`
        };

        const endpoint = new URL('/api/chat', config.ollamaUrl).toString(); // Standard Ollama endpoint
        
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(45000) // 45s timeout
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Local AI server responded with status ${response.status}: ${errorText}`);
        }

        const data = await response.json();
        const text = data.message?.content || '';
        res.json({ text });
    } catch (e) {
        res.status(500).json({ error: `Plugin failed to proxy request to local AI: ${e.message}` });
    }
});

// --- IBT Analysis ---
routes.post('/api/ibt/analyze', (req, res) => {
    if (!req.body || req.body.length === 0) {
        return res.status(400).json({ error: 'No .ibt file data received.' });
    }
    try {
        const summary = analyzeIbt(req.body);
        res.json(summary);
    } catch (e) {
        res.status(500).json({ error: `Failed to analyze IBT data: ${e.message}` });
    }
});


// --- History ---
routes.get('/api/history', (req, res) => {
    try {
        const rows = db.prepare('SELECT key, evolution_json FROM evolutions').all();
        const history = rows.reduce((acc, row) => {
            acc[row.key] = JSON.parse(row.evolution_json);
            return acc;
        }, {});
        res.json(history);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

routes.post('/api/history', (req, res) => {
    try {
        const { evolution } = req.body;
        if (!evolution || !evolution.car || !evolution.track) {
            return res.status(400).json({ error: 'Invalid evolution data provided.' });
        }
        const key = `${evolution.car}|${evolution.track}`;
        db.prepare('INSERT OR REPLACE INTO evolutions (key, evolution_json) VALUES (?, ?)')
          .run(key, JSON.stringify(evolution));
        res.status(201).json({ message: 'Evolution saved.' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

routes.delete('/api/history/:key', (req, res) => {
    try {
        const { key } = req.params;
        db.prepare('DELETE FROM evolutions WHERE key = ?').run(key);
        res.status(204).send();
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// --- Sessions ---
routes.get('/api/sessions', (req, res) => {
    try {
        const rows = db.prepare('SELECT summary_json FROM sessions ORDER BY date DESC').all();
        const summaries = rows.map(row => JSON.parse(row.summary_json));
        res.json(summaries);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

routes.post('/api/sessions', (req, res) => {
    try {
        const summary = req.body;
        if (!summary || !summary.id) {
            return res.status(400).json({ error: 'Invalid session summary data.' });
        }
        db.prepare('INSERT OR REPLACE INTO sessions (id, date, car, track, summary_json) VALUES (?, ?, ?, ?, ?)')
          .run(summary.id, summary.date, summary.car, summary.track, JSON.stringify(summary));
        res.status(201).json({ message: 'Session archived.' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// --- Journals ---
routes.get('/api/journals', (req, res) => {
    try {
        const rows = db.prepare('SELECT * FROM journals ORDER BY date DESC').all();
        const journals = rows.map(row => ({ ...row, tags: JSON.parse(row.tags_json || '[]') }));
        res.json(journals);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

routes.post('/api/journals', (req, res) => {
    try {
        const { id, car, track, date, content, tags } = req.body;
        db.prepare('INSERT OR REPLACE INTO journals (id, car, track, date, content, tags_json) VALUES (?, ?, ?, ?, ?, ?)')
          .run(id, car, track, date, content, JSON.stringify(tags || []));
        res.status(201).json({ message: 'Journal saved.' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

routes.get('/api/journals/tags', (req, res) => {
    try {
        const rows = db.prepare('SELECT tags_json FROM journals').all();
        const allTags = new Set();
        rows.forEach(row => {
            const tags = JSON.parse(row.tags_json || '[]');
            tags.forEach(tag => allTags.add(tag));
        });
        res.json(Array.from(allTags));
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// --- Preferences ---
routes.get('/api/preferences', (req, res) => {
    res.json(preferences);
});

routes.post('/api/preferences', (req, res) => {
    try {
        Object.assign(preferences, req.body);
        res.json({ message: 'Preferences updated.' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// --- Car Map ---
routes.post('/update-car-map', (req, res) => {
    try {
        const newMap = req.body;
        fs.writeFileSync(CUSTOM_CAR_MAP_PATH, JSON.stringify(newMap, null, 2));
        loadAndMergeCustomCarMap();
        res.json({ type: 'carMapUpdated', data: { count: Object.keys(newMap).length } });
    } catch (e) {
        res.status(500).json({ error: `Failed to write custom car map: ${e.message}` });
    }
});

// --- TTS Status ---
routes.get('/api/tts/local/status', (req, res) => {
    if (preferences.voice_provider !== 'local') {
        return res.json({ status: 'disabled' });
    }
    if (ttsProcess && !ttsProcess.killed) {
        // A more robust check would be to ping the server, but this is a good start.
        return res.json({ status: 'running' });
    }
    return res.json({ status: 'stopped' });
});

// --- Broadcast ---
routes.get('/api/broadcast/settings', (req, res) => res.json(broadcastSettings));
routes.post('/api/broadcast/settings', (req, res) => {
    Object.assign(broadcastSettings, req.body);
    if (!broadcastSettings.enabled) {
        wssBroadcast.clients.forEach(c => c.close());
    }
    res.json({ message: 'Broadcast settings updated.' });
});
routes.get('/api/broadcast/history', (req, res) => res.json(broadcastHistory));
routes.post('/api/broadcast', (req, res) => {
    const event = msg(req.body.type, req.body.data);
    const eventStr = JSON.stringify(event);
    wssBroadcast.clients.forEach(ws => safeSend(ws, eventStr));
    broadcastHistory.unshift(event);
    if (broadcastHistory.length > 200) broadcastHistory.pop();
    res.status(202).json({ message: 'Event broadcasted.' });
});

// --- Implemented API Endpoints ---
routes.get('/api/coaching-plans', (req, res) => {
    try {
        const rows = db.prepare('SELECT * FROM coaching_plans ORDER BY date DESC').all();
        const plans = rows.map(row => ({
            ...row,
            themes: JSON.parse(row.themes_json || '[]'),
            plan: JSON.parse(row.plan_json || '[]'),
        }));
        res.json(plans);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

routes.post('/api/coaching-plans', (req, res) => {
    try {
        const { id, car, track, date, themes, plan } = req.body;
        db.prepare('INSERT OR REPLACE INTO coaching_plans (id, car, track, date, themes_json, plan_json) VALUES (?, ?, ?, ?, ?, ?)')
          .run(id, car, track, date, JSON.stringify(themes || []), JSON.stringify(plan || []));
        res.status(201).json({ message: 'Plan saved.' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

routes.get('/api/reflections', (req, res) => {
    try {
        const rows = db.prepare('SELECT * FROM reflections').all();
        const reflections = rows.reduce((acc, row) => {
            acc[row.id] = row.reflection_text;
            return acc;
        }, {});
        res.json(reflections);
    } catch(e) {
        res.status(500).json({ error: e.message });
    }
});

routes.post('/api/reflections', (req, res) => {
    try {
        const { id, reflection } = req.body;
        db.prepare('INSERT OR REPLACE INTO reflections (id, reflection_text) VALUES (?, ?)')
          .run(id, reflection);
        res.status(201).json({ message: 'Reflection saved.' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

routes.get('/api/radio-history', (req, res) => {
    try {
        const rows = db.prepare('SELECT * FROM radio_history ORDER BY timestamp DESC LIMIT 100').all();
        res.json(rows);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

routes.get('/api/milestones/completed', (req, res) => {
    try {
        const rows = db.prepare('SELECT id FROM completed_milestones').all();
        const ids = rows.map(r => r.id);
        res.json(ids);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

routes.post('/api/milestones/completed', (req, res) => {
    try {
        const { id } = req.body;
        if (!id) return res.status(400).json({ error: 'Missing id' });
        db.prepare('INSERT OR IGNORE INTO completed_milestones (id) VALUES (?)').run(id);
        res.status(201).json({ message: 'Milestone saved.' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

routes.get('/api/easter-eggs/completed', (req, res) => {
    try {
        const rows = db.prepare('SELECT id FROM completed_easter_eggs').all();
        const ids = rows.map(r => r.id);
        res.json(ids);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

routes.post('/api/easter-eggs/completed', (req, res) => {
    try {
        const { id } = req.body;
        if (!id) return res.status(400).json({ error: 'Missing id' });
        db.prepare('INSERT OR IGNORE INTO completed_easter_eggs (id) VALUES (?)').run(id);
        res.status(201).json({ message: 'Easter egg saved.' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

routes.get('/api/profile', (req, res) => {
    try {
        const profile = db.prepare('SELECT * FROM user_profile WHERE id = 1').get();
        if (profile) {
            res.json(profile);
        } else {
            const defaultProfile = { id: 1, name: 'Driver', persona: 'Strategist', skill: 'Intermediate' };
            db.prepare('INSERT INTO user_profile (id, name, persona, skill) VALUES (?, ?, ?, ?)')
              .run(defaultProfile.id, defaultProfile.name, defaultProfile.persona, defaultProfile.skill);
            res.json(defaultProfile);
        }
    } catch(e) {
        res.status(500).json({ error: e.message });
    }
});

routes.post('/api/profile', (req, res) => {
    try {
        const { name, persona, skill } = req.body;
        db.prepare('INSERT OR REPLACE INTO user_profile (id, name, persona, skill) VALUES (1, ?, ?, ?)')
          .run(name, persona, skill);
        res.status(201).json({ message: 'Profile saved.' });
    } catch(e) {
        res.status(500).json({ error: e.message });
    }
});


// Other endpoints (placeholders)
routes.put('/api/coaching-plans/:id', (req, res) => res.json({ message: 'Plan updated.'}));
routes.get('/api/corner-history', (req, res) => res.json([]));
routes.post('/api/corner-reflection', (req, res) => res.json({ reflection: 'This is a placeholder reflection from the backend.' }));
routes.get('/api/marketplace/presets', (req, res) => res.json([]));
routes.post('/api/marketplace/presets', (req, res) => res.status(201).json({ message: 'Preset saved.'}));
routes.post('/api/marketplace/presets/:id/like', (req, res) => res.json({ message: 'Liked.'}));
routes.post('/api/marketplace/presets/:id/download', (req, res) => res.json({ message: 'Downloaded.'}));
routes.get('/api/contributors/:id', (req, res) => res.status(404).json({ error: 'Not found.' }));
routes.get('/api/voice-clips/:persona', (req, res) => res.json([]));
routes.delete('/api/voice-clips/:persona/:cueId', (req, res) => res.status(204).send());
routes.get('/api/diagnostics', (req, res) => res.json({
    iracingConnected: false,
    websocketClients: 0,
    lastTelemetryTick: 0,
    lastRadioMessage: null,
}));
routes.post('/api/lap/save', (req, res) => res.status(201).json({ message: 'Lap saved.'}));
routes.post('/api/track/save', (req, res) => res.status(201).json({ message: 'Track saved.'}));