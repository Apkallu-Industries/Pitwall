// shared/services/SharedMemoryReader.cjs
// Universal Sovereign Shared Memory Reader
// Uses Koffi for Win32 memory mapping with strict lazy-loading.

const EventEmitter = require('events');

let koffi = null;
let kernel32 = null;

const FILE_MAP_READ = 0x0004;

async function loadKoffi() {
    if (koffi) return { koffi, kernel32 };
    try {
        koffi = require('koffi');
        const k32Lib = koffi.load('kernel32.dll');
        kernel32 = {};

        // Bind required Win32 APIs
        // Note: Windows API uses stdcall convention
        kernel32.OpenFileMappingW = k32Lib.stdcall('OpenFileMappingW', 'void *', ['uint32', 'int', 'str16']);
        kernel32.MapViewOfFile = k32Lib.stdcall('MapViewOfFile', 'void *', ['void *', 'uint32', 'uint32', 'uint32', 'size_t']);
        kernel32.UnmapViewOfFile = k32Lib.stdcall('UnmapViewOfFile', 'int', ['void *']);
        kernel32.CloseHandle = k32Lib.stdcall('CloseHandle', 'int', ['void *']);

        return { koffi, kernel32 };
    } catch (e) {
        console.error('[SharedMemoryReader] ❌ Failed to load Koffi/Kernel32:', e.message);
        throw e;
    }
}

class SharedMemoryReader extends EventEmitter {
    constructor(config = {}) {
        super();
        this.mapName = config.mapName || 'Local\\SimSharedMemory';
        this.structConfig = config.struct; // { Struct, size }
        this.pollInterval = config.pollInterval || null;

        this.handle = null;
        this.view = null;
        this._timer = null;
        this.isRunning = false;
    }

    async start() {
        if (this.isRunning) return;

        try {
            const { kernel32: k32 } = await loadKoffi();

            this.handle = k32.OpenFileMappingW(FILE_MAP_READ, 0, this.mapName);
            if (!this.handle || (typeof this.handle === 'object' && this.handle.isNull?.())) {
                throw new Error(`Could not open mapping: ${this.mapName}`);
            }

            this.view = k32.MapViewOfFile(this.handle, FILE_MAP_READ, 0, 0, 0);
            if (!this.view || (typeof this.view === 'object' && this.view.isNull?.())) {
                if (this.handle) k32.CloseHandle(this.handle);
                throw new Error(`Could not map view of: ${this.mapName}`);
            }

            this.isRunning = true;
            if (this.pollInterval) {
                this._timer = setInterval(() => this._tick(), this.pollInterval);
                this._timer.unref?.();
            }
            console.log(`[SharedMemoryReader] 🏛️ Connected to ${this.mapName}`);

        } catch (err) {
            console.warn(`[SharedMemoryReader] ⚠️ Connection failed: ${err.message}`);
            this.stop();
            throw err;
        }
    }

    stop() {
        if (this._timer) {
            clearInterval(this._timer);
            this._timer = null;
        }

        if (this.view || this.handle) {
            if (this.view) kernel32.UnmapViewOfFile(this.view);
            if (this.handle) kernel32.CloseHandle(this.handle);
            this.view = null;
            this.handle = null;
        }

        this.isRunning = false;
    }

    /**
     * Fast-path read: direct decode from the mapped view.
     * @returns {object|null}
     */
    read() {
        if (!this.isRunning || !this.view || !this.structConfig?.Struct) return null;
        try {
            return koffi.decode(this.view, this.structConfig.Struct);
        } catch (err) {
            return null;
        }
    }

    _tick() {
        const data = this.read();
        if (data) this.emit('data', data);
    }
}


module.exports = SharedMemoryReader;
