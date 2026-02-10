const EventEmitter = require('events');
const path = require('path');
const yaml = require('js-yaml');

// Load the compiled native module
function loadBinding() {
  const bindingPath = path.join(__dirname, 'build', 'Release', 'iracing_native.node');
  try {
    return require(bindingPath);
  } catch (err) {
    throw new Error(`Failed to load iRacing N-API addon from ${bindingPath}. Build it first with: cd iRacing/native-addon && npm run build:iracing. Error: ${err.message}`);
  }
}

/**
 * IRacingClient - High-level wrapper around the N-API addon
 * Provides event-driven telemetry with automatic polling
 */
class IRacingClient extends EventEmitter {
  constructor(binding, opts = {}) {
    super();
    const { tickRateHz = 60, timeoutMs = 60 } = opts;
    this.binding = binding;
    this.tickRateHz = tickRateHz;
    this.timeoutMs = timeoutMs;
    this.polling = false;
    this.intervalId = null;
    this.connected = false;
    this.lastTick = -1;
    this.lastSessionUpdate = -1;
    this.currentSessionInfo = null;
    
    // Debounce/cooldown for connection state changes
    this._lastDisconnectLog = 0;
    this._lastReconnectLog = 0;
    this._reconnectCooldown = 1000; // 1 second cooldown between reconnect attempts
    this._lastReconnectAttempt = 0;
    this._disconnectDebounce = 500; // Require 500ms of disconnection before logging
    this._disconnectStart = 0;
    this._suppressConnectionLogs = false;
  }

  async start(opts = {}) {
    if (this.polling) return;

    const tickRateHz = opts.tickRateHz || this.tickRateHz;
    const intervalMs = Math.max(16, Math.floor(1000 / tickRateHz));

    // Attempt initial connection
    try {
      this.connected = this.binding.connect();
      if (this.connected) {
        console.log('[IRacingClient] Connected to iRacing shared memory');
        this.emit('stateChange', { connected: true });

        // Get initial session info
        const rawSession = this.binding.getSessionInfo();
        if (rawSession) {
          try {
            this.currentSessionInfo = yaml.load(rawSession.replace(/\0/g, ''));
            this.emit('sessionInfo', rawSession);
          } catch (e) {
            console.warn('[IRacingClient] Failed to parse initial session info');
          }
        }
      } else {
        console.log('[IRacingClient] Not connected to iRacing (sim not running)');
        this.emit('stateChange', { connected: false });
      }
    } catch (err) {
      console.error('[IRacingClient] Connection error:', err.message);
      this.emit('stateChange', { connected: false });
    }

    this.polling = true;
    this.intervalId = setInterval(() => {
      this.poll();
    }, intervalMs);
  }

  poll() {
    const now = Date.now();
    
    try {
      // Check if still connected
      const isConnected = this.binding.isConnected();

      if (!isConnected) {
        // Track when disconnection started for debouncing
        if (this.connected && this._disconnectStart === 0) {
          this._disconnectStart = now;
        }
        
        // Only consider disconnected after debounce period
        const disconnectDuration = this._disconnectStart > 0 ? (now - this._disconnectStart) : 0;
        
        if (this.connected && disconnectDuration >= this._disconnectDebounce) {
          this.connected = false;
          // Rate-limit disconnect logs (max once per 5 seconds)
          if (now - this._lastDisconnectLog > 5000) {
            console.log('[IRacingClient] Lost connection to iRacing');
            this._lastDisconnectLog = now;
          }
          this.emit('stateChange', { connected: false });
        }

        // Try to reconnect (with cooldown to prevent thrashing)
        if (now - this._lastReconnectAttempt >= this._reconnectCooldown) {
          this._lastReconnectAttempt = now;
          const reconnected = this.binding.connect();
          if (reconnected) {
            this.connected = true;
            this._disconnectStart = 0; // Reset disconnect tracker
            // Rate-limit reconnect logs (max once per 5 seconds)
            if (now - this._lastReconnectLog > 5000) {
              console.log('[IRacingClient] Reconnected to iRacing');
              this._lastReconnectLog = now;
            }
            this.emit('stateChange', { connected: true });
          }
        }
        return;
      }

      // Reset disconnect tracker since we're connected
      this._disconnectStart = 0;

      // Mark as connected if we weren't before
      if (!this.connected) {
        this.connected = true;
        console.log('[IRacingClient] Connection established');
        this.emit('stateChange', { connected: true });
      }

      // Get telemetry frame
      const frame = this.binding.getTelemetry();

      if (!frame || !frame.connected || !frame.telemetry) {
        return;
      }

      // Only emit if we have new data
      if (frame.tickCount !== undefined && frame.tickCount > this.lastTick) {
        this.lastTick = frame.tickCount;

        const rawTelemetry = frame.telemetry;

        // Transform to match legacy adapter structure for UI compatibility
        const structuredFrame = {
          type: 'telemetry:frame',
          source: 'iracing',
          sequence: frame.tickCount,
          timestampSim: rawTelemetry.SessionTime || 0,
          timestampHost: frame.timestamp || Date.now(),

          // Top-level UI fields for direct component access
          currentLap: rawTelemetry.Lap || 0,
          lapDistPct: rawTelemetry.LapDistPct || 0,

          // UI Compatibility Layer (Flattened for TelemetryOverlay.jsx)
          speed: Math.round((rawTelemetry.Speed || 0) * 3.6), // KPH
          rpm: Math.round(rawTelemetry.RPM || 0),
          gear: rawTelemetry.Gear || 0,
          throttle: (rawTelemetry.Throttle || 0) * 100,
          brake: (rawTelemetry.Brake || 0) * 100,
          clutch: (rawTelemetry.Clutch || 0) * 100,
          fuel: rawTelemetry.FuelLevel || 0,

          tireTemps: {
            fl: rawTelemetry.LFtempCL || 0,
            fr: rawTelemetry.RFtempCL || 0,
            rl: rawTelemetry.LRtempCL || 0,
            rr: rawTelemetry.RRtempCL || 0
          },
          tirePressures: {
            fl: rawTelemetry.LFpress || 0,
            fr: rawTelemetry.RFpress || 0,
            rl: rawTelemetry.LRpress || 0,
            rr: rawTelemetry.RRpress || 0
          },
          g: {
            lat: rawTelemetry.LatAccel || 0,
            long: rawTelemetry.LongAccel || 0,
            vert: rawTelemetry.VertAccel || 0
          },

          carState: {
            speedKph: Math.round((rawTelemetry.Speed || 0) * 3.6),
            gear: rawTelemetry.Gear || 0,
            rpm: Math.round(rawTelemetry.RPM || 0),
            throttle: rawTelemetry.Throttle || 0,
            brake: rawTelemetry.Brake || 0,
            clutch: rawTelemetry.Clutch || 0,
            steeringAngle: rawTelemetry.SteeringWheelAngle || 0
          },
          session: {
            trackName: this.currentSessionInfo?.WeekendInfo?.TrackDisplayName || this.currentSessionInfo?.WeekendInfo?.TrackName || 'Monza',
            carName: this.currentSessionInfo?.DriverInfo?.Drivers?.[this.currentSessionInfo?.DriverInfo?.DriverCarIdx]?.CarScreenName || 'Unknown',
            sessionId: this.lastSessionUpdate || 'ir_live',
            isReplay: rawTelemetry.IsReplayPlaying === 1
          },
          position: {
            lap: rawTelemetry.Lap || 0,
            lapDistPct: rawTelemetry.LapDistPct || 0,
            lapCurrentLapTime: rawTelemetry.LapCurrentLapTime || 0,
            lapLastLapTime: rawTelemetry.LapLastLapTime || 0,
            lapBestLapTime: rawTelemetry.LapBestLapTime || 0
          },
          tyres: {
            LF: {
              temp: rawTelemetry.LFtempCL || 0,
              pressure: rawTelemetry.LFpress || 0,
              wear: rawTelemetry.LFwearL || 0
            },
            RF: {
              temp: rawTelemetry.RFtempCL || 0,
              pressure: rawTelemetry.RFpress || 0,
              wear: rawTelemetry.RFwearL || 0
            },
            LR: {
              temp: rawTelemetry.LRtempCL || 0,
              pressure: rawTelemetry.LRpress || 0,
              wear: rawTelemetry.LRwearL || 0
            },
            RR: {
              temp: rawTelemetry.RRtempCL || 0,
              pressure: rawTelemetry.RRpress || 0,
              wear: rawTelemetry.RRwearL || 0
            }
          },
          signals: {
            throttle: { pedal: rawTelemetry.Throttle || 0 },
            braking: { 
              pedal: rawTelemetry.Brake || 0,
              lockup: (rawTelemetry.LFwearL > 0.9 || rawTelemetry.RFwearL > 0.9) // Simplified lockup detection
            },
            clutch: { pedal: rawTelemetry.Clutch || 0 },
            dynamics: {
              speed: rawTelemetry.Speed || 0, // m/s
              yawRate: rawTelemetry.YawRate || 0, // rad/s
              latAccel: rawTelemetry.LatAccel || 0,
              longAccel: rawTelemetry.LongAccel || 0
            },
            steering: {
              angle: rawTelemetry.SteeringWheelAngle || 0 // radians
            }
          },
          // Timing object for SessionEngine lap detection
          // IMPORTANT: iRacing returns -1 for invalid times. We normalize to 0 to prevent
          // falsy-but-truthy (-1) values from breaking lapTime validation in SessionEngine.
          timing: {
            currentLapTime: Math.max(0, rawTelemetry.LapCurrentLapTime || 0),
            lastLapTime: Math.max(0, rawTelemetry.LapLastLapTime || 0),
            bestLapTime: Math.max(0, rawTelemetry.LapBestLapTime || 0),
            lapDeltaToOptimalLap: rawTelemetry.LapDeltaToOptimalLap || 0,
            lapDeltaToBestLap: rawTelemetry.LapDeltaToBestLap || 0,
            currentSector: rawTelemetry.PlayerTrackSurface || 0
          },
          // Sector times — iRacing SDK does NOT expose individual sector splits.
          // SessionEngine computes sectors from lapDistPct thresholds (track-specific).
          // Do NOT set sector_1 to LapCurrentLapTime — it's NOT a sector time and
          // confuses the cumulative sector detection branch in SessionEngine.
          sector_1: 0,
          sector_2: 0,
          sector_3: 0,

          racecraft: {
            deltaToSessionBestLap: rawTelemetry.LapDeltaToBestLap || 0,
            deltaToSessionOptimalLap: rawTelemetry.LapDeltaToOptimalLap || 0,
            deltaToSessionLastLap: rawTelemetry.LapDeltaToSessionLastLap || 0,
            // Add default combat object to prevent SessionEngine crash
            combat: {
              sideBySide: false,
              overlapFront: false,
              overlapRear: false,
              inTraffic: false
            }
          },
          // Flags for SessionEngine pit/track detection and CornerAnalyzer filtering
          flags: {
            onTrack: rawTelemetry.IsOnTrack === 1 || rawTelemetry.IsOnTrack === true,
            isInPit: rawTelemetry.OnPitRoad === 1 || rawTelemetry.IsInPitLane === 1 || rawTelemetry.OnPitRoad === true,
            isReplay: rawTelemetry.IsReplayPlaying === 1 || rawTelemetry.IsReplayPlaying === true,
            yellowFlag: rawTelemetry.SessionFlags ? (rawTelemetry.SessionFlags & 0x08) !== 0 : false,
            blueFlag: rawTelemetry.SessionFlags ? (rawTelemetry.SessionFlags & 0x20) !== 0 : false,
            // Full session flags decode (irsdk_Flags bitmask)
            redFlag: rawTelemetry.SessionFlags ? (rawTelemetry.SessionFlags & 0x10) !== 0 : false,
            caution: rawTelemetry.SessionFlags ? (rawTelemetry.SessionFlags & 0x4000) !== 0 : false,
            cautionWaving: rawTelemetry.SessionFlags ? (rawTelemetry.SessionFlags & 0x8000) !== 0 : false,
            debris: rawTelemetry.SessionFlags ? (rawTelemetry.SessionFlags & 0x40) !== 0 : false,
            greenFlag: rawTelemetry.SessionFlags ? (rawTelemetry.SessionFlags & 0x04) !== 0 : false,
            checkered: rawTelemetry.SessionFlags ? (rawTelemetry.SessionFlags & 0x01) !== 0 : false,
            oneLapToGreen: rawTelemetry.SessionFlags ? (rawTelemetry.SessionFlags & 0x0200) !== 0 : false,
            rawSessionFlags: rawTelemetry.SessionFlags || 0,
          },
          raw: {
            fuel: rawTelemetry.FuelLevel || 0,
            fuelPct: rawTelemetry.FuelLevelPct || 0,
            latAccel: rawTelemetry.LatAccel || 0,
            longAccel: rawTelemetry.LongAccel || 0,
            vertAccel: rawTelemetry.VertAccel || 0
          },
          // Include ALL 335 raw telemetry variables for full access
          rawAll: rawTelemetry
        };

        // ═══════════════════════════════════════════════════════
        // 📊 STANDINGS: Build lightweight competitor board
        // Throttled to once per 2s — team names + best laps + positions
        // ═══════════════════════════════════════════════════════
        if (this._standingsCounter === undefined) this._standingsCounter = 0;
        this._standingsCounter++;
        if (this._standingsCounter % 120 === 1) { // ~every 2s at 60Hz
          try {
            const drivers = this.currentSessionInfo?.DriverInfo?.Drivers;
            const bestLapTimes = rawTelemetry.CarIdxBestLapTime;
            const positions = rawTelemetry.CarIdxPosition;
            const lastLapTimes = rawTelemetry.CarIdxLastLapTime;
            const playerIdx = this.currentSessionInfo?.DriverInfo?.DriverCarIdx ?? 0;

            if (drivers && bestLapTimes && Array.isArray(bestLapTimes)) {
              const entries = [];
              let sessionBestTime = Infinity;
              let sessionBestEntry = null;

              for (let i = 0; i < drivers.length; i++) {
                const d = drivers[i];
                if (!d || !d.UserName) continue;
                // Skip pace car (CarIsPaceCar) and spectators
                if (d.CarIsPaceCar === 1 || d.CarIsPaceCar === '1') continue;

                const bestLap = bestLapTimes[i];
                const lastLap = lastLapTimes?.[i];
                const pos = positions?.[i];

                // Skip invalid laps (iRacing uses -1 or 0 for no time)
                const hasBest = bestLap && bestLap > 0 && bestLap < 9999;
                const hasLast = lastLap && lastLap > 0 && lastLap < 9999;

                const entry = {
                  carIdx: i,
                  name: d.TeamName || d.UserName,
                  driverName: d.UserName,
                  teamName: d.TeamName || null,
                  carNumber: d.CarNumber,
                  carClass: d.CarClassShortName || '',
                  position: pos || 0,
                  bestLapTime: hasBest ? bestLap : null,
                  lastLapTime: hasLast ? lastLap : null,
                  isSelf: i === playerIdx,
                };

                entries.push(entry);

                if (hasBest && bestLap < sessionBestTime) {
                  sessionBestTime = bestLap;
                  sessionBestEntry = entry;
                }
              }

              // Sort by position
              entries.sort((a, b) => (a.position || 999) - (b.position || 999));

              structuredFrame.standings = {
                entries,
                sessionBest: sessionBestEntry ? {
                  name: sessionBestEntry.name,
                  teamName: sessionBestEntry.teamName,
                  driverName: sessionBestEntry.driverName,
                  carNumber: sessionBestEntry.carNumber,
                  lapTime: sessionBestTime,
                  isSelf: sessionBestEntry.isSelf,
                } : null,
                totalCars: entries.length,
                timestamp: Date.now(),
              };
            }
          } catch (e) {
            // Standings extraction is non-critical — never crash the telemetry loop
          }
        }

        // ═══════════════════════════════════════════════════════
        // 🚨 HAZARD TRACKER: Real-time off-track/incident detection
        // Runs at ~10Hz — monitors CarIdxTrackSurface for cars going off
        // and calculates spatial relevance (ahead / behind / at player)
        // ═══════════════════════════════════════════════════════
        if (this._hazardCounter === undefined) this._hazardCounter = 0;
        if (this._carTrackState === undefined) this._carTrackState = {}; // { carIdx: { surface, since, lapDistPct } }
        if (this._activeHazards === undefined) this._activeHazards = [];
        this._hazardCounter++;

        if (this._hazardCounter % 6 === 0) { // ~10Hz at 60Hz tick
          try {
            const trackSurfaces = rawTelemetry.CarIdxTrackSurface;
            const lapDistPcts = rawTelemetry.CarIdxLapDistPct;
            const playerIdx = this.currentSessionInfo?.DriverInfo?.DriverCarIdx ?? 0;
            const playerLapDistPct = rawTelemetry.LapDistPct || 0;
            const drivers = this.currentSessionInfo?.DriverInfo?.Drivers;

            if (trackSurfaces && lapDistPcts && drivers) {
              const now = Date.now();
              const newHazards = [];

              // irsdk_TrkLoc enum: -1=NotInWorld, 0=OffTrack, 1=InPitStall, 2=AproachingPits, 3=OnTrack
              for (let i = 0; i < drivers.length; i++) {
                const d = drivers[i];
                if (!d || !d.UserName) continue;
                if (d.CarIsPaceCar === 1 || d.CarIsPaceCar === '1') continue;
                if (i === playerIdx) continue; // Don't track ourselves

                const surface = trackSurfaces[i];
                const carDistPct = lapDistPcts[i];
                const prev = this._carTrackState[i];

                // Detect transition from OnTrack (3) to OffTrack (0) or NotInWorld (-1)
                const wasOnTrack = prev && (prev.surface === 3);
                const isOffTrack = surface === 0 || surface === -1;

                if (wasOnTrack && isOffTrack) {
                  // Car just went off! Calculate relevance to player
                  // Signed distance on track: positive = ahead, negative = behind
                  let relDistPct = carDistPct - playerLapDistPct;
                  // Wrap around track (handle start/finish crossing)
                  if (relDistPct > 0.5) relDistPct -= 1.0;
                  if (relDistPct < -0.5) relDistPct += 1.0;

                  const name = d.TeamName || d.UserName;
                  const carNumber = d.CarNumber;

                  newHazards.push({
                    carIdx: i,
                    name,
                    teamName: d.TeamName || null,
                    driverName: d.UserName,
                    carNumber,
                    hazardType: 'off_track',
                    trackPct: carDistPct,
                    relativeDistPct: relDistPct,     // +ahead, -behind
                    isAhead: relDistPct > 0 && relDistPct < 0.4, // ahead within ~40% of track
                    isBehind: relDistPct < 0,
                    distanceAhead: relDistPct > 0 ? relDistPct : null,
                    timestamp: now,
                  });
                }

                // Update stored state
                this._carTrackState[i] = { surface, since: now, lapDistPct: carDistPct };
              }

              // Merge new hazards into active list and expire old ones (>15s)
              const expiryCutoff = now - 15000;
              this._activeHazards = this._activeHazards.filter(h => h.timestamp > expiryCutoff);
              for (const h of newHazards) {
                // Deduplicate - same car can't trigger twice within 10s
                const existing = this._activeHazards.find(e => e.carIdx === h.carIdx);
                if (!existing || (now - existing.timestamp > 10000)) {
                  this._activeHazards.push(h);
                }
              }

              // Attach to frame
              structuredFrame.hazards = {
                active: this._activeHazards.filter(h => h.timestamp > expiryCutoff),
                newThisTick: newHazards,
                yellowFlag: structuredFrame.flags.yellowFlag,
                caution: structuredFrame.flags.caution,
                playerLapDistPct,
                timestamp: now,
              };
            }
          } catch (e) {
            // Hazard detection is non-critical — never crash the telemetry loop
          }
        }

        // Emit structured frame
        // Periodic diagnostic: Log key telemetry values every ~5 seconds
        if (this._diagCounter === undefined) this._diagCounter = 0;
        this._diagCounter++;
        if (this._diagCounter % 300 === 0) { // ~5s at 60Hz
          console.log(`[IRacingClient] 📊 DIAG: lap=${structuredFrame.position?.lap} lapDistPct=${structuredFrame.position?.lapDistPct?.toFixed(3)} speedKph=${structuredFrame.carState?.speedKph} onTrack=${structuredFrame.flags?.onTrack} trackName="${structuredFrame.session?.trackName}"`);
        }
        this.emit('tick', structuredFrame);

        // Check for session info updates
        const status = this.binding.getStatus();
        if (status && status.sessionInfoUpdate !== this.lastSessionUpdate) {
          this.lastSessionUpdate = status.sessionInfoUpdate;
          const rawSession = this.binding.getSessionInfo();
          if (rawSession) {
            try {
              this.currentSessionInfo = yaml.load(rawSession.replace(/\0/g, ''));
              this.emit('sessionInfo', rawSession);
            } catch (e) {
              console.warn('[IRacingClient] Failed to parse updated session info');
            }
          }
        }
      }
    } catch (err) {
      console.error('[IRacingClient] Polling error:', err.message);
      this.emit('stateChange', { connected: false });
    }
  }

  async stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.polling = false;

    if (this.binding && this.connected) {
      try {
        this.binding.disconnect();
        console.log('[IRacingClient] Disconnected from iRacing');
      } catch (err) {
        console.error('[IRacingClient] Disconnect error:', err.message);
      }
    }

    this.connected = false;
    this.emit('stateChange', { connected: false });
  }

  // Compatibility methods for legacy API
  getVarHeaders() {
    // N-API addon doesn't expose headers directly, but we can get them from a telemetry frame
    const frame = this.binding.getTelemetry();
    if (frame && frame.telemetry) {
      return Object.keys(frame.telemetry).map(name => ({ name }));
    }
    return [];
  }

  getTelemetry(name) {
    const frame = this.binding.getTelemetry();
    return frame && frame.telemetry ? frame.telemetry[name] : undefined;
  }

  getAllTelemetry() {
    const frame = this.binding.getTelemetry();
    return frame && frame.telemetry ? frame.telemetry : {};
  }

  getSessionInfo() {
    return this.binding.getSessionInfo();
  }

  getStatus() {
    return this.binding.getStatus();
  }
}

function createIRacingClient(options = {}) {
  const binding = loadBinding();
  return new IRacingClient(binding, options);
}

module.exports = { createIRacingClient };

