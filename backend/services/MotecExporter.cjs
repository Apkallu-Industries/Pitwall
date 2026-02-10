const fs = require('fs');
const path = require('path');
const { validateUnifiedSample } = require('../../shared/schemas/UnifiedTelemetrySample.cjs');

/**
 * Canonical MoTeC Channel Names
 */
const CHANNELS = {
    TIME: 'Time',
    RPM: 'RPM',
    SPEED: 'Speed',
    GEAR: 'Gear',
    THROTTLE: 'Throttle',
    BRAKE: 'Brake',
    STEERING: 'Steering',
    G_LAT: 'G Lat',
    G_LON: 'G Lon',
    G_VERT: 'G Vert',
    TYRE_TEMP_FL: 'Tyre Temp FL',
    TYRE_TEMP_FR: 'Tyre Temp FR',
    TYRE_TEMP_RL: 'Tyre Temp RL',
    TYRE_TEMP_RR: 'Tyre Temp RR',
    TYRE_PRES_FL: 'Tyre Pres FL',
    TYRE_PRES_FR: 'Tyre Pres FR',
    TYRE_PRES_RL: 'Tyre Pres RL',
    TYRE_PRES_RR: 'Tyre Pres RR'
};

const UNITS = {
    [CHANNELS.TIME]: 's',
    [CHANNELS.RPM]: 'rpm',
    [CHANNELS.SPEED]: 'km/h',
    [CHANNELS.THROTTLE]: '%',
    [CHANNELS.BRAKE]: '%',
    [CHANNELS.STEERING]: 'deg',
    [CHANNELS.G_LAT]: 'g',
    [CHANNELS.G_LON]: 'g',
    [CHANNELS.G_VERT]: 'g',
    [CHANNELS.TYRE_TEMP_FL]: 'C',
    [CHANNELS.TYRE_TEMP_FR]: 'C',
    [CHANNELS.TYRE_TEMP_RL]: 'C',
    [CHANNELS.TYRE_TEMP_RR]: 'C',
    [CHANNELS.TYRE_PRES_FL]: 'psi',
    [CHANNELS.TYRE_PRES_FR]: 'psi',
    [CHANNELS.TYRE_PRES_RL]: 'psi',
    [CHANNELS.TYRE_PRES_RR]: 'psi'
};

/**
 * MotecExporter - Part of the Cathedral Shared Core.
 * Generates MoTeC-compatible CSV files from UnifiedTelemetrySample signals.
 */
class MotecExporter {
    constructor() {
        this.buffer = [];
        this.beacons = [];
        this.sessionMeta = null;
        this.isRecording = false;
        this.maxBufferSize = 100000; // Hard limit (~1.6 hours at 60Hz)
    }

    /**
     * startSession - Initialize a new recording sequence.
     * @param {Object} meta - Session metadata (venue, vehicle, driver, sim).
     */
    startSession(meta = {}) {
        console.log(`[MoTeC] 🟢 Session start: ${meta.sim || 'Generic'} @ ${meta.venue || 'Unknown'}`);
        this.buffer = [];
        this.beacons = [];
        this.isRecording = true;
        this.sessionMeta = {
            venue: meta.venue || 'Unknown Track',
            vehicle: meta.vehicle || 'Unknown Car',
            driver: meta.driver || 'Cathedral Driver',
            sim: meta.sim || 'Generic Sim',
            date: new Date().toLocaleDateString(),
            time: new Date().toLocaleTimeString(),
            sampleRate: meta.sampleRate || 60
        };
    }

    /**
     * addSample - Consumes a UnifiedTelemetrySample and buffers it.
     * @param {import('../../shared/schemas/UnifiedTelemetrySample.cjs').UnifiedTelemetrySample} sample 
     */
    addSample(sample) {
        if (!this.isRecording) return;
        
        // Validation (Dev Mode / Soft-log)
        const validation = validateUnifiedSample(sample);
        if (!validation.valid) {
            if (this.buffer.length % 1000 === 0) {
                console.warn(`[MoTeC] ⚠️ Contract Violation: ${validation.errors.join(', ')}`);
            }
        }

        if (this.buffer.length >= this.maxBufferSize) {
            console.warn('[MoTeC] ⚠️ Buffer limit reached. Auto-finalizing.');
            this.finalize();
            return;
        }

        const row = {
            [CHANNELS.TIME]: sample.time.toFixed(4),
            [CHANNELS.RPM]: Math.round(sample.rpm),
            [CHANNELS.SPEED]: sample.speed.toFixed(1),
            [CHANNELS.GEAR]: sample.gear,
            [CHANNELS.THROTTLE]: (sample.throttle * 100).toFixed(1),
            [CHANNELS.BRAKE]: (sample.brake * 100).toFixed(1),
            [CHANNELS.STEERING]: sample.steering.toFixed(2),
            [CHANNELS.G_LAT]: sample.gForce?.lat.toFixed(3) || 0,
            [CHANNELS.G_LON]: sample.gForce?.lon.toFixed(3) || 0,
            [CHANNELS.G_VERT]: sample.gForce?.vert.toFixed(3) || 0,
            [CHANNELS.TYRE_TEMP_FL]: sample.tyres?.temps[0]?.toFixed(1) || 0,
            [CHANNELS.TYRE_TEMP_FR]: sample.tyres?.temps[1]?.toFixed(1) || 0,
            [CHANNELS.TYRE_TEMP_RL]: sample.tyres?.temps[2]?.toFixed(1) || 0,
            [CHANNELS.TYRE_TEMP_RR]: sample.tyres?.temps[3]?.toFixed(1) || 0,
            [CHANNELS.TYRE_PRES_FL]: sample.tyres?.pressures[0]?.toFixed(2) || 0,
            [CHANNELS.TYRE_PRES_FR]: sample.tyres?.pressures[1]?.toFixed(2) || 0,
            [CHANNELS.TYRE_PRES_RL]: sample.tyres?.pressures[2]?.toFixed(2) || 0,
            [CHANNELS.TYRE_PRES_RR]: sample.tyres?.pressures[3]?.toFixed(2) || 0
        };

        this.buffer.push(row);
    }

    /**
     * addBeacon - Marks a specific time as a lap completion marker.
     * @param {number} time - Relative session time in seconds.
     */
    addBeacon(time) {
        if (!this.isRecording) return;
        this.beacons.push(time.toFixed(3));
        console.log(`[MoTeC] 🚩 Beacon: ${time.toFixed(3)}s`);
    }

    /**
     * finalize - Writes the buffer to a MoTeC CSV and resets.
     * @param {string} [customPath] - Optional override for export path.
     * @returns {Promise<string|null>} Path to the exported file.
     */
    async finalize(customPath = null) {
        if (!this.isRecording && this.buffer.length === 0) return null;

        const fileName = `Telemetry_${this.sessionMeta.sim}_${Date.now()}.csv`;
        const exportFile = customPath || path.join(process.cwd(), 'exports', fileName);
        
        const dir = path.dirname(exportFile);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

        try {
            if (this.buffer.length === 0) {
                this.isRecording = false;
                return null;
            }

            const csv = this._generateMoTeCCSV();
            fs.writeFileSync(exportFile, csv, 'utf8');
            console.log(`[MoTeC] ✅ Export complete: ${exportFile} (${this.buffer.length} samples)`);
            
            this.isRecording = false;
            this.buffer = [];
            this.beacons = [];
            return exportFile;
        } catch (err) {
            console.error('[MoTeC] ❌ Finalization failed:', err.message);
            this.isRecording = false;
            return null;
        }
    }

    /**
     * Internal: Formats MoTeC CSV metadata and data rows.
     */
    _generateMoTeCCSV() {
        const metadata = [
            `"VENUE","${this.sessionMeta.venue}"`,
            `"VEHICLE ID","${this.sessionMeta.vehicle}"`,
            `"VEHICLE DESC","${this.sessionMeta.sim}"`,
            `"DRIVER","${this.sessionMeta.driver}"`,
            `"LOG DATE","${this.sessionMeta.date}"`,
            `"LOG TIME","${this.sessionMeta.time}"`,
            `"SAMPLE RATE","${this.sessionMeta.sampleRate}"`,
            `"BEACON MARKERS","${this.beacons.join(' ')}"`
        ];

        const channelKeys = Object.values(CHANNELS);
        const headerRow = '"",' + channelKeys.map(c => `"${c}"`).join(',');
        const unitRow = '"",' + channelKeys.map(c => `"${UNITS[c] || ''}"`).join(',');
        
        const dataRows = this.buffer.map(row => {
            return '"",' + channelKeys.map(ch => row[ch] ?? 0).join(',');
        });

        return [...metadata, headerRow, unitRow, ...dataRows].join('\n');
    }
}

module.exports = new MotecExporter();
