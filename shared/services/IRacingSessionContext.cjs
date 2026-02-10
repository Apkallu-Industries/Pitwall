/**
 * IRacingSessionContext - The Single Source of Truth for iRacing Data
 * 
 * This object is updated by the SessionEngine and read by all UI components
 * and AI services. It maintains a clean, structured snapshot of the current
 * simulation state.
 */

class IRacingSessionContext {
  constructor() {
    this.reset();
  }

  reset() {
    this.signals = {}; // Semantic signals from SignalExtractor
    // 1. Session & Environment
    this.session = {
      sessionId: null,
      trackId: null,        // iRacing numeric TrackID (e.g. 247 = Monza Combined, 239 = Monza GP)
      trackName: null,       // Display name (e.g. "Autodromo Nazionale Monza")
      trackConfig: null,     // Configuration name (e.g. "Grand Prix", "Combined", "Endurance")
      trackConfigId: null,   // Normalized config-aware ID (e.g. "monza_combined", "monza_gp")
      trackLength: null,
      carId: null,
      carName: null,
      carClass: null,
      sessionType: 'practice', // practice, quali, race
      sessionState: 'garage',   // garage, grid, racing, finished
      weather: {
        trackTemp: null,
        airTemp: null,
        humidity: null,
      },
      simTime: 0,
      lastApexDistPct: 0,
    };

    // 2. Driver Info
    this.driver = {
      driverId: null,
      name: null,
      iRating: null,
      license: null,
      safetyRating: null,
      preferredName: null, // User-defined name from settings
      gender: 'neutral',   // User-defined gender
      coachingMode: 'full', // full, targeted, minimal
      style: {
        style: 'Neutral',
        traits: [],
        confidence: 0
      },
      history: {
        avgOverallScore: 0,
        bestOverallScore: 0,
        totalLaps: 0,
        archetype: 'Neutral'
      },
      playbook: null,
      racecraftState: {
        classification: 'clean_air',
        traits: [],
        confidence: 0,
        pressure: 'low'
      },
      emotion: {
        stress: 0,
        focus: 80,
        flow: 0
      },
      skillProfile: null
    };

    // 3. Lap Tracking
    this.lap = {
      combatBuffer: [], // Frames with tactical interaction
      currentLap: 1,
      currentLapTime: 0,
      currentSectors: [0, 0, 0], // Current lap sector splits in ms
      lastCompletedLap: null, // { lapNumber, lapTime, lapTimeSeconds, drivingScore, classification, aiSummary }
      bestLap: null,          // { lapNumber, lapTime, lapTimeSeconds }
      bestSectors: [],        // [s1, s2, s3, ...] - All-time session bests
      lastNLaps: [],          // Ring buffer of last 10 lap summaries
      totalLapsComplete: 0,
    };

    // 4. Stint & Fuel (NEW)
    this.stint = {
      fuelStart: null,
      fuelNow: null,
      tyreSet: 1,
      stintLaps: 0,
      stintStartLap: 1,
      pitStops: 0,
    };

    // 5. Flags & Incidents (NEW)
    this.flags = {
      yellow: false,
      black: false,
      blue: false,
      white: false,
      checkered: false,
      incidentCount: 0,
      incidentsThisLap: 0,
    };

    // 6. Live Telemetry (Throttled for UI)
    this.live = {
      speed: 0,
      gear: 0,
      rpm: 0,
      brake: 0,
      throttle: 0,
      clutch: 0,
      steering: 0,
      delta: 0,
      lapDistPct: 0,
      onTrack: false,
      inPits: false,
      isReplay: false,
      // Extended Sacred Stream fields
      fuelLevel: 0,
      latAccel: 0,
      longAccel: 0,
    };

    // 7. Rig Profile (Hardware Context)
    this.rigProfile = {
      rigId: null,
      rank: 'BRONZE',
      pcTier: 1,
      gearTier: 1,
      confidence: 0
    };

    // Metadata
    this.meta = {
      lastUpdated: null,
      lastLapCompleteTime: null,
      contextVersion: 2,
    };
  }

  /**
   * Update full context from a telemetry frame
   */
  updateFromFrame(frame) {
    if (!frame) return;

    // Update live state
    if (frame.carState) {
      this.live.speed = Math.round(frame.carState.speedKph || 0);
      this.live.gear = frame.carState.gear;
      this.live.rpm = Math.round(frame.carState.rpm || 0);
      this.live.throttle = Math.round((frame.carState.throttle || 0) * 100);
      this.live.brake = Math.round((frame.carState.brake || 0) * 100);
      this.live.clutch = Math.round((frame.carState.clutch || 0) * 100);
      this.live.steering = frame.carState.steering;
    }

    // Extended Sacred Stream: Fuel level
    if (frame.raw && typeof frame.raw.fuel === 'number') {
      this.live.fuelLevel = frame.raw.fuel;
    }

    // Extended Sacred Stream: G-forces
    if (frame.raw) {
      this.live.latAccel = frame.raw.latAccel || frame.raw.LatAccel || 0;
      this.live.longAccel = frame.raw.longAccel || frame.raw.LongAccel || 0;
    }

    if (frame.position) {
      this.live.lapDistPct = frame.position.lapDistPct;
      this.live.onTrack = frame.position.onTrack;
      this.live.inPits = frame.position.isInPit;
      this.lap.currentLap = frame.position.lap;
    }

    if (frame.session) {
      this.session.simTime = frame.timestampHost;
      this.live.isReplay = frame.session.isReplay;

      // Flags
      if (frame.session.flags) {
        this.flags.yellow = frame.session.flags.yellow || false;
        this.flags.blue = frame.session.flags.blue || false;
        this.flags.black = frame.session.flags.black || false;
      }
    }

    this.meta.lastUpdated = Date.now();
  }

  /**
   * Snapshot a completed lap
   */
  markLapCompleted(lapSummary) {
    this.lap.lastCompletedLap = lapSummary;
    this.lap.totalLapsComplete++;

    // Update best lap
    if (!this.lap.bestLap || lapSummary.lapTime < this.lap.bestLap.lapTime) {
      this.lap.bestLap = {
        lapNumber: lapSummary.lapNumber,
        lapTime: lapSummary.lapTime,
        lapTimeSeconds: lapSummary.lapTimeSeconds,
      };
    }

    // Push to ring buffer (max 10)
    this.lap.lastNLaps.unshift(lapSummary);
    if (this.lap.lastNLaps.length > 10) {
      this.lap.lastNLaps.pop();
    }

    this.stint.stintLaps++;
    this.meta.lastLapCompleteTime = Date.now();
  }
}

module.exports = new IRacingSessionContext();
