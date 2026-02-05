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
          timing: {
            currentLapTime: rawTelemetry.LapCurrentLapTime || 0,
            lastLapTime: rawTelemetry.LapLastLapTime || 0,
            bestLapTime: rawTelemetry.LapBestLapTime || 0,
            lapDeltaToOptimalLap: rawTelemetry.LapDeltaToOptimalLap || 0,
            lapDeltaToBestLap: rawTelemetry.LapDeltaToBestLap || 0,
            currentSector: rawTelemetry.PlayerTrackSurface || 0
          },
          // Sector times for corner analytics (cumulative from lap start)
          sector_1: (rawTelemetry.LapCurrentLapTime > 0 && rawTelemetry.LapDistPct > 0) ? rawTelemetry.LapCurrentLapTime : 0,
          sector_2: 0, // iRacing doesn't expose individual sector splits this way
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
            blueFlag: rawTelemetry.SessionFlags ? (rawTelemetry.SessionFlags & 0x20) !== 0 : false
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

