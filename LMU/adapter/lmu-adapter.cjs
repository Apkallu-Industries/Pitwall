const EventEmitter = require('events');
const axios = require('axios');
const lmuNativeReader = require('./lmu-reader-native.cjs');

class LmuAdapter extends EventEmitter {
    constructor(options = {}) {
        super();
        this.options = {
            restUrl: options.restUrl || 'http://[::1]:6397/rest/watch/standings',
            fallbackUrl: options.fallbackUrl || 'http://localhost:6397/rest/watch/standings',
            pollInterval: options.pollInterval || 1000, // Metadata polling (1Hz)
            ...options
        };

        this.lastRestData = null;
        this.pollTimer = null;
        this.running = false;
        this.isConnected = false;
        this.lastNativeFrameTime = 0;
        this.lastNativeData = null;
        // Pit state tracking for transition detection
        this.lastPitState = 'NONE';
        this.lastSessionInfo = null;
        this.lastTrackName = null;
        this.lastCarName = null;
    }

    async start() {
        if (this.running) return true;
        this.running = true;

        console.log(`[LMU] 🏛️ Starting Sovereign Hybrid Ingestion...`);

        // 1. Start Metadata Polling (REST) - Still useful for standings
        this.pollTimer = setInterval(() => this.pollRest(), this.options.pollInterval);

        // 2. Start Native SHM Ingestion
        try {
            await lmuNativeReader.startLMUReader((frame) => {
                this._handleNativeFrame(frame);
            });
        } catch (err) {
            console.error('[LMU] ❌ Native reader failed:', err.message);
        }

        // Emit initial monitoring state so UI knows the adapter is alive and listening
        this.emit('telemetry:state', { state: 'running', game: 'lmu', monitoring: true });

        return true;
    }

    _handleNativeFrame(frame) {
        this.lastNativeFrameTime = Date.now();
        this.lastNativeData = frame;

        // Ensure game context is attached
        frame.game = 'lmu';

        if (!this.isConnected) {
            this.isConnected = true;
            this.emit('telemetry:state', { state: 'running', game: 'lmu' });
        }

        // Suppress garbage native frames to prevent confusion in Session/Legend Engine
        const nativeIsGarbage = frame.sample?.speedKmh > 1000 ||
            frame.sample?.gear > 10 ||
            frame.sample?.gear < -2;

        if (nativeIsGarbage) return;

        // 🟢 PRE-EMPTIVE HYBRID MERGE: Enforce REST Authority on Session Data
        // We split the responsibilities:
        // - Native: Physics, Speed, RPM, Inputs (High Frequency)
        // - REST: Laps, Position, Sectors, Timing (Low Frequency, High Accuracy)
        if (this.lastRestData) {
            const rest = this.lastRestData;

            // Forcefully overwrite scoring data with REST values
            // We trust REST over Native for these fields 100%
            frame.sample.laps = rest.lapsCompleted || 0;
            frame.sample.position = rest.position || 0;
            frame.sample.lapDistance = rest.lapDistance || 0;

            // Construct authoritative timing block from REST
            frame.timing = {
                lastLapTime: (rest.lastLapTime > 0) ? rest.lastLapTime : null,
                bestLapTime: (rest.bestLapTime > 0) ? rest.bestLapTime : null,
                currentSector: rest.sector || 1, // 1-based sector
                timeIntoLap: rest.timeIntoLap || 0,
                estimatedLapTime: rest.estimatedLapTime || 0
            };

            // Inject Flags from REST
            if (rest.flag) {
                frame.flags = {
                    flag: rest.flag,
                    underYellow: rest.underYellow || false,
                    gamePhase: rest.gamePhase || 'GREEN'
                };
            }
        }

        // If native frame contains session metadata, emit it (REST may be empty)
        if (frame.session && (frame.session.trackName || frame.session.carName)) {
            this.emit('telemetry:sessionInfo', {
                trackName: frame.session.trackName,
                carName: frame.session.carName || frame.session.vehicleName,
                driverName: 'Player',
                session: 'Practice'
            });
        }

        this.emit('telemetry:frame', frame);
    }

    _mapRestToUnified(player, ts) {
        return {
            game: 'lmu',
            ts: ts,
            packetId: 0,
            meta: { source: 'rest' },
            sample: {
                speedKmh: player.carVelocity?.velocity ? player.carVelocity.velocity * 3.6 : 0,
                gear: player.gear || 0,
                rpm: player.rpm || 0,
                throttle: 0, // Not available in REST
                brake: 0,    // Not available in REST
                steering: 0,
                fuel: player.fuelFraction || 0,
                clutch: 0,
                position: player.position || 0,
                laps: player.lapsCompleted || 0,
                lapDistance: player.lapDistance || 0
            },
            // Pit Stop Detection 🏁
            pit: {
                state: player.pitState || 'NONE',      // ENTERING, STOPPED, EXITING, NONE
                isPitting: player.pitting || false,
                pitStops: player.pitstops || 0,
                inGarageStall: player.inGarageStall || false,
                pitLapDistance: player.pitLapDistance || 0
            },
            // Race Position
            position: {
                current: player.position || 0,
                qualification: player.qualification || 0,
                lapsBehindLeader: player.lapsBehindLeader || 0,
                lapsBehindNext: player.lapsBehindNext || 0,
                timeBehindLeader: player.timeBehindLeader || 0,
                timeBehindNext: player.timeBehindNext || 0
            },
            // Timing
            timing: {
                lastLapTime: player.lastLapTime > 0 ? player.lastLapTime : null,
                bestLapTime: player.bestLapTime > 0 ? player.bestLapTime : null,
                currentSector: player.sector || 'SECTOR1',
                timeIntoLap: player.timeIntoLap || 0,
                estimatedLapTime: player.estimatedLapTime || 0
            },
            // Flags
            flags: {
                flag: player.flag || 'NONE',
                underYellow: player.underYellow || false,
                gamePhase: player.gamePhase || 'GREEN'
            }
        };
    }

    async pollRest() {
        try {
            const baseUrl = this.options.restUrl.replace('/standings', '');
            const fallbackBase = this.options.fallbackUrl.replace('/standings', '');

            // 1. Fetch Standings (player, car, position)
            let standingsResponse;
            try {
                standingsResponse = await axios.get(`${baseUrl}/standings`, { timeout: 1000 });
            } catch (ipv6Err) {
                standingsResponse = await axios.get(`${fallbackBase}/standings`, { timeout: 1000 });
            }

            const standingsData = standingsResponse.data;
            const standings = Array.isArray(standingsData) ? standingsData : (standingsData.standings || []);

            // 2. Fetch SessionInfo (track name, session type)
            let sessionInfo = {};
            try {
                const sessionResponse = await axios.get(`${baseUrl}/sessionInfo`, { timeout: 1000 });
                sessionInfo = sessionResponse.data || {};
            } catch (sessionErr) {
                try {
                    const sessionResponse = await axios.get(`${fallbackBase}/sessionInfo`, { timeout: 1000 });
                    sessionInfo = sessionResponse.data || {};
                } catch (e) { /* Ignore */ }
            }

            // 3. Fetch Standings History (lap times, deltas, trends)
            let standingsHistory = {};
            try {
                const historyResponse = await axios.get(`${baseUrl}/standings/history`, { timeout: 1000 });
                standingsHistory = historyResponse.data || {};
            } catch (historyErr) {
                try {
                    const historyResponse = await axios.get(`${fallbackBase}/standings/history`, { timeout: 1000 });
                    standingsHistory = historyResponse.data || {};
                } catch (e) { /* Ignore */ }
            }

            if (!this.isConnected && (standings.length > 0 || sessionInfo.trackName)) {
                this.isConnected = true;
                this.emit('telemetry:state', { state: 'running', game: 'lmu' });
            }

            // Identify player
            const playerIndex = standings.findIndex(s => s.player || s.isPlayer || s.focus);
            let player = null;

            if (playerIndex !== -1) {
                player = standings[playerIndex];
                this.lastRestData = player;
            }

            // Extract session metadata - Priority: sessionInfo -> Player Object -> 'Unknown'
            const trackName = sessionInfo.trackName || player?.trackName || 'Unknown';
            const carName = player?.vehicleName || sessionInfo.vehicleName || 'Unknown';
            const driverName = player?.driverName || sessionInfo.playerName || 'Player';
            const sessionType = sessionInfo.session || player?.sessionType || 'Practice';

            // Emit session info if we have valid data
            if (trackName !== 'Unknown' || carName !== 'Unknown') {
                this.emit('telemetry:sessionInfo', {
                    trackName,
                    carName,
                    driverName,
                    session: sessionType
                });

                // 4. Fetch Track Map (One-off per session/track change)
                if (trackName !== 'Unknown' && this.lastTrackName !== trackName) {
                    this.lastTrackName = trackName;
                    try {
                        const mapResponse = await axios.get(`${baseUrl}/trackmap`, { timeout: 2000 });
                        if (Array.isArray(mapResponse.data)) {
                            console.log(`[LMU] 🗺️ Valid Track Map found for ${trackName} (${mapResponse.data.length} points)`);
                            this.emit('telemetry:trackMap', {
                                trackName,
                                points: mapResponse.data
                            });
                        }
                    } catch (mapErr) {
                        // Try fallback URL
                        try {
                            const mapResponse = await axios.get(`${fallbackBase}/trackmap`, { timeout: 2000 });
                            if (Array.isArray(mapResponse.data)) {
                                console.log(`[LMU] 🗺️ Valid Track Map found for ${trackName} (fallback)`);
                                this.emit('telemetry:trackMap', {
                                    trackName,
                                    points: mapResponse.data
                                });
                            }
                        } catch (e) { /* Ignore map errors, it's optional */ }
                    }
                }

                // 5. Resolve Vehicle Model (One-off per car change)
                if (carName !== 'Unknown' && this.lastCarName !== carName) {
                    this.lastCarName = carName;
                    const vehiclesUrl = `${baseUrl.replace('/watch', '')}/sessions/getAllVehicles`;
                    const vehiclesFallback = `${fallbackBase.replace('/watch', '')}/sessions/getAllVehicles`;

                    // Helper to parse vehicle string
                    const resolveVehicle = async (url) => {
                        const res = await axios.get(url, { timeout: 2000 });
                        const entry = res.data.find(c =>
                            (c.vehicle && c.vehicle.includes(carName)) ||
                            (c.desc && c.desc.includes(carName))
                        );

                        if (entry) {
                            // Extract Manufacturer from class (e.g., AMR_LMGT3 -> Aston Martin)
                            let manufacturer = 'Unknown';
                            let model = 'Unknown';

                            const cls = entry.classes?.[0] || '';
                            if (cls.includes('AMR')) manufacturer = 'Aston Martin';
                            else if (cls.includes('Ferrari')) manufacturer = 'Ferrari';
                            else if (cls.includes('Porsche')) manufacturer = 'Porsche';
                            else if (cls.includes('BMW')) manufacturer = 'BMW';
                            else if (cls.includes('Lamborghini')) manufacturer = 'Lamborghini';
                            else if (cls.includes('McLaren')) manufacturer = 'McLaren';
                            else if (cls.includes('Cadillac')) manufacturer = 'Cadillac';
                            else if (cls.includes('Toyota')) manufacturer = 'Toyota';
                            else if (cls.includes('Peugeot')) manufacturer = 'Peugeot';
                            else if (cls.includes('Alpine')) manufacturer = 'Alpine';
                            else if (cls.includes('Corvette')) manufacturer = 'Corvette';
                            else if (cls.includes('Oreca')) manufacturer = 'Oreca';
                            else if (cls.includes('Vanwall')) manufacturer = 'Vanwall';
                            else if (cls.includes('Glickenhaus')) manufacturer = 'Glickenhaus';
                            else if (cls.includes('Isotta')) manufacturer = 'Isotta Fraschini';

                            model = cls.replace(/_/g, ' ');

                            console.log(`[LMU] 🏎️ Vehicle Resolved: ${manufacturer} ${model}`);

                            this.emit('telemetry:vehicleInfo', {
                                manufacturer,
                                model,
                                class: entry.classes?.[1] || cls,
                                team: carName
                            });
                        }
                    };

                    try {
                        await resolveVehicle(vehiclesUrl);
                    } catch (e) {
                        try { await resolveVehicle(vehiclesFallback); } catch (err) { /* Ignore */ }
                    }
                }
            }

            // --- LIVE DELTAS CALCULATION ---
            if (player && standings.length > 0) {
                const playerSlotId = player.slotID ?? 0;
                const playerHistory = standingsHistory[playerSlotId] || [];

                // Calculate lap time trends
                const lapTimes = playerHistory
                    .filter(h => h.lapTime > 0)
                    .map(h => h.lapTime);

                const bestLapTime = lapTimes.length > 0 ? Math.min(...lapTimes) : null;
                const lastLapTime = lapTimes.length > 0 ? lapTimes[lapTimes.length - 1] : null;
                const deltaToPersonalBest = lastLapTime && bestLapTime ? lastLapTime - bestLapTime : null;

                // Calculate average lap time (last 3 laps for trend)
                const recentLaps = lapTimes.slice(-3);
                const avgLapTime = recentLaps.length > 0
                    ? recentLaps.reduce((a, b) => a + b, 0) / recentLaps.length
                    : null;

                // Find leader and car ahead
                const leader = standings.find(s => s.position === 1);
                const carAhead = standings.find(s => s.position === player.position - 1);
                const carBehind = standings.find(s => s.position === player.position + 1);

                this.emit('telemetry:liveDeltas', {
                    // Position gaps
                    position: player.position || 0,
                    gapToLeader: player.timeBehindLeader || 0,
                    gapToNext: player.timeBehindNext || 0,
                    lapsBehindLeader: player.lapsBehindLeader || 0,
                    lapsBehindNext: player.lapsBehindNext || 0,

                    // Lap time analysis
                    lastLapTime,
                    bestLapTime,
                    deltaToPersonalBest,
                    avgLapTime,
                    estimatedLapTime: player.estimatedLapTime || null,

                    // Sector times
                    sector1: player.currentSectorTime1 > 0 ? player.currentSectorTime1 : null,
                    sector2: player.currentSectorTime2 > 0 ? player.currentSectorTime2 : null,
                    bestSector1: player.bestSectorTime1 > 0 ? player.bestSectorTime1 : null,
                    bestSector2: player.bestSectorTime2 > 0 ? player.bestSectorTime2 : null,

                    // Battle info
                    carAhead: carAhead ? {
                        name: carAhead.driverName,
                        gap: player.timeBehindNext,
                        position: carAhead.position
                    } : null,
                    carBehind: carBehind ? {
                        name: carBehind.driverName,
                        gap: carBehind.timeBehindNext,
                        position: carBehind.position
                    } : null,

                    // Trend indicator (-1: slower, 0: same, 1: faster)
                    trend: recentLaps.length >= 2
                        ? (recentLaps[recentLaps.length - 1] < recentLaps[recentLaps.length - 2] ? 1 : -1)
                        : 0,

                    timestamp: Date.now()
                });
            }

            // --- PIT STATE TRANSITION DETECTION ---
            if (player) {
                const currentPitState = player.pitState || 'NONE';

                // Detect pit entry
                if (currentPitState === 'ENTERING' && this.lastPitState !== 'ENTERING') {
                    console.log('[LMU] 🏁 Pit Entry Detected');
                    this.emit('telemetry:pitState', {
                        event: 'PIT_ENTRY',
                        state: currentPitState,
                        pitStops: player.pitstops || 0,
                        timestamp: Date.now()
                    });
                }

                // Detect pit stopped (in box)
                if (currentPitState === 'STOPPED' && this.lastPitState !== 'STOPPED') {
                    console.log('[LMU] 🔧 In Pit Box');
                    this.emit('telemetry:pitState', {
                        event: 'PIT_STOPPED',
                        state: currentPitState,
                        pitStops: player.pitstops || 0,
                        timestamp: Date.now()
                    });
                }

                // Detect pit exit
                if (currentPitState === 'EXITING' && this.lastPitState !== 'EXITING') {
                    console.log('[LMU] 🚀 Pit Exit Detected');
                    this.emit('telemetry:pitState', {
                        event: 'PIT_EXIT',
                        state: currentPitState,
                        pitStops: player.pitstops || 0,
                        timestamp: Date.now()
                    });
                }

                this.lastPitState = currentPitState;
            }

            // Emit REST-derived frame if native is silent or sending garbage data
            if (player) {
                const now = Date.now();
                const nativeIsGarbage = !this.lastNativeData ||
                    this.lastNativeData.sample?.speedKmh > 1000 ||
                    this.lastNativeData.sample?.gear > 10 ||
                    this.lastNativeData.sample?.gear < -2;

                if (now - this.lastNativeFrameTime > 2000 || nativeIsGarbage) {
                    const restFrame = this._mapRestToUnified(player, now);
                    this.emit('telemetry:frame', restFrame);
                }
            }

            // --- RACE CONTROL FLAGS ---
            if (sessionInfo) {
                this.emit('telemetry:raceControl', {
                    gamePhase: sessionInfo.gamePhase || 5,
                    yellowFlagState: sessionInfo.yellowFlagState || 'NONE',
                    sectorFlags: sessionInfo.sectorFlag || ['UNKNOWN', 'UNKNOWN', 'UNKNOWN'],
                    trackTemp: sessionInfo.trackTemp || 0,
                    ambientTemp: sessionInfo.ambientTemp || 0,
                    raining: sessionInfo.raining || 0,
                    session: sessionInfo.session || 'PRACTICE1',
                    timeRemaining: sessionInfo.timeRemainingInGamePhase || 0
                });
            }

            this.emit('telemetry:standings', standings);
        } catch (err) {
            // REST failures are non-critical during native intake
        }
    }

    stop() {
        this.running = false;
        this.isConnected = false;
        if (this.pollTimer) clearInterval(this.pollTimer);
        lmuNativeReader.stopLMUReader();
        this.emit('telemetry:state', { state: 'stopped', game: 'lmu' });
        console.log('[LMU] 🛑 Stopped.');
    }
}

module.exports = LmuAdapter;
