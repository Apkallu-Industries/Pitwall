const EventEmitter = require('events');
const path = require('path');
const yaml = require('js-yaml');

// Light wrapper around the N-API client.
// Emits: telemetry:frame, telemetry:sessionInfo, telemetry:state
class IracingAdapterNapi extends EventEmitter {
  constructor(options = {}) {
    super();
    const { tickRateHz = 60, timeoutMs = 60 } = options;
    this.tickRateHz = tickRateHz;
    this.timeoutMs = timeoutMs;
    this.client = null;
    this.running = false;
  }

  async start() {
    if (this.running) return true;
    this.running = true;

    // Load the N-API client factory
    try {
      const clientFactory = require('../native-addon/client.cjs');
      this.client = clientFactory.createIRacingClient({ tickRateHz: this.tickRateHz, timeoutMs: this.timeoutMs });
    } catch (err) {
      console.error('[iRacing N-API] Failed to create client:', err.message);
      this.emit('telemetry:state', { state: 'stopped', game: 'iracing', error: err.message });
      this.running = false;
      return false;
    }

    this.client.on('tick', (snapshot) => {
      // Emit raw snapshot; downstream mapping/parity tests can adapt as needed
      this.emit('telemetry:frame', snapshot);
    });

    this.client.on('sessionInfo', (yamlDoc) => {
      const sessionInfo = normalizeSessionInfo(yamlDoc);

      // Always log once; include fallback fields when unknown
      if (!this._loggedSessionInfo) {
        console.log('[iRacing N-API] SessionInfo event', {
          typeofPayload: typeof yamlDoc,
          trackName: sessionInfo.trackName || 'Unknown',
          carName: sessionInfo.carName || 'Unknown',
          sessionType: sessionInfo.sessionType || 'Unknown',
          sessionId: sessionInfo.SessionID || sessionInfo.sessionId || 'Unknown'
        });
        this._loggedSessionInfo = true;
      }

      this.emit('telemetry:sessionInfo', sessionInfo);
    });

    this.client.on('stateChange', (state) => {
      this.emit('telemetry:state', { state: state.connected ? 'running' : 'stopped', game: 'iracing' });
    });

    await this.client.start({ tickRateHz: this.tickRateHz, timeoutMs: this.timeoutMs });
    return true;
  }

  async stop() {
    if (!this.running) return true;
    this.running = false;
    if (this.client) await this.client.stop();
    return true;
  }
}

// Normalize iRacing SessionInfo YAML into a minimal object for SessionEngine
function normalizeSessionInfo(rawYaml) {
  if (!rawYaml) return {};
  try {
    // iRacing SessionInfo sometimes contains embedded nulls; strip them before parsing
    const cleaned = typeof rawYaml === 'string' ? rawYaml.replace(/\0/g, '') : rawYaml;
    const doc = typeof cleaned === 'string' ? yaml.load(cleaned) : cleaned;
    if (!doc || typeof doc !== 'object') return {};

    const weekend = doc.WeekendInfo || {};
    const driverInfo = doc.DriverInfo || {};
    const drivers = driverInfo.Drivers || [];
    // Use DriverCarIdx to find the PLAYER's car — drivers[0] is NOT always the player in multiplayer
    const playerIdx = driverInfo.DriverCarIdx ?? 0;
    const primaryDriver = drivers.find(d => d.CarIdx === playerIdx) || drivers[playerIdx] || drivers[0] || {};

    const trackName = weekend.TrackDisplayName || weekend.TrackName || weekend.TrackID || doc.TrackName;
    const trackConfig = weekend.TrackConfigName || null; // e.g. "Grand Prix", "Combined", "Oval"
    const trackId = weekend.TrackID || null;             // Numeric iRacing track ID (unique per config)
    const trackLength = weekend.TrackLength || weekend.TrackLengthOfficial || doc.TrackLength;
    const carName = primaryDriver.CarScreenNameShort || primaryDriver.CarScreenName || primaryDriver.CarPath || driverInfo.DriverCarModel || doc.CarName;
    const carClass = primaryDriver.CarClassShortName || primaryDriver.CarClassRelSpeed || primaryDriver.CarClassID || driverInfo.DriverCarClassShortName;

    const sessions = doc.SessionInfo?.Sessions || [];
    const firstSession = sessions[0] || {};
    const sessionType = firstSession.SessionName || firstSession.SessionType || doc.SessionType;

    const sessionId = doc.SessionInfo?.SessionID || doc.SubSessionID || doc.SessionID;

    const normalized = {
      raw: doc,
      trackName,
      trackConfig,
      TrackID: trackId,
      trackLength,
      carName,
      carClass,
      sessionType,
      SessionID: sessionId,
      SubSessionID: doc?.SubSessionID,
      sessionId,
      game: 'iracing'
    };

    // If still missing track/car, emit minimal hints for downstream logging
    if (!normalized.trackName || !normalized.carName) {
      normalized._debug = {
        hasWeekendInfo: !!doc.WeekendInfo,
        hasDriverInfo: !!doc.DriverInfo,
        keys: Object.keys(doc || {})
      };
    }

    return normalized;
  } catch (err) {
    console.error('[iRacing N-API] Failed to parse SessionInfo YAML:', err.message);
    return { raw: rawYaml, game: 'iracing' };
  }
}

module.exports = IracingAdapterNapi;
