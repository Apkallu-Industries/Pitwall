// Game_Template/adapter/template-adapter.cjs
const SharedMemoryReader = require('../../shared/services/SharedMemoryReader.cjs');
const normalizeFrame = require('./template-normalizer.cjs');
const extractIdentity = require('./template-identity.cjs');
const structProvider = require('./template-structs.cjs');

class TemplateAdapter {
    constructor(emitter) {
        this.emitter = emitter;
        this.reader = null;
        this.isRunning = false;
    }

    async start() {
        if (this.isRunning) return;

        console.log('[TemplateAdapter] 🏛️ Starting Sovereign Blueprints (Shared Memory)...');

        try {
            // Lazy-load the struct and koffi
            const structConfig = structProvider.loadKoffi();
            if (!structConfig.koffi) {
                throw new Error('Native Koffi module not available for template');
            }

            this.reader = new SharedMemoryReader({
                struct: structConfig,
                mapName: 'Local\\SimSharedMemory', // Override for specific sim discovery
            });

            this.reader.on('data', (raw) => {
                try {
                    const identity = extractIdentity(raw);
                    const frame = normalizeFrame(raw, identity);
                    this.emitter.emit('telemetry:frame', frame);
                } catch (err) {
                    // Silently drop malformed frames
                }
            });

            await this.reader.start();
            this.isRunning = true;
            this.emitter.emit('telemetry:state', { state: 'running', game: 'template' });

        } catch (err) {
            console.error('[TemplateAdapter] ❌ Failed to start:', err.message);
            this.stop();
        }
    }

    stop() {
        if (this.reader) {
            this.reader.stop();
            this.reader = null;
        }
        this.isRunning = false;
        this.emitter.emit('telemetry:state', { state: 'stopped', game: 'template' });
        console.log('[TemplateAdapter] 🛑 Blueprints Inactive.');
    }
}

module.exports = TemplateAdapter;
