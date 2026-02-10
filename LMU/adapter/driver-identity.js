/**
 * LMU Driver Identity Validator
 * 
 * CRITICAL: Ensures "YOU" marker identifies the correct driver
 * 
 * Problem: LMU telemetry may not expose unique driver ID, leading to:
 * - Misidentifying AI car as player
 * - Showing player on track when actually in pit
 * - Using stale cached identity from previous session
 * 
 * Solution: Multi-field validation with confidence scoring
 * - Primary: Steam ID (if authenticated)
 * - Secondary: Persistent driver name (remembered across sessions)
 * - Tertiary: Car number + team name
 * - Quaternary: Pit stall index
 * - Fallback: Manual user selection
 * 
 * NEW: Persistent identity - remembers your driver name across sessions
 */

const fs = require('fs');
const path = require('path');

// Persistent identity file location
const IDENTITY_FILE = path.join(process.cwd(), '.ddre-driver-identity.json');

class DriverIdentityValidator {
  constructor() {
    this.identity = {
      method: 'unidentified', // unidentified, steam, persistent, car-number, manual
      confidence: 0, // 0-100
      steamId: null,
      carNumber: null,
      teamName: null,
      driverName: null,
      pitStall: null,
      carIndex: null, // Index in standings array
      lastValidated: null
    };

    this.sessionFingerprint = null; // Detect session changes
    this.validationHistory = []; // Track identity changes
    
    // Load persistent identity from disk
    this.persistentIdentity = this.loadPersistentIdentity();
  }

  /**
   * Load persistent identity from disk
   */
  loadPersistentIdentity() {
    try {
      if (fs.existsSync(IDENTITY_FILE)) {
        const data = JSON.parse(fs.readFileSync(IDENTITY_FILE, 'utf8'));
        console.log('[DriverIdentity] 📂 Loaded persistent identity:', data.driverName);
        return data;
      }
    } catch (err) {
      console.warn('[DriverIdentity] ⚠️ Failed to load persistent identity:', err.message);
    }
    return null;
  }

  /**
   * Save persistent identity to disk
   */
  savePersistentIdentity(driverName, carNumber = null) {
    try {
      const data = {
        driverName,
        carNumber,
        savedAt: new Date().toISOString()
      };
      fs.writeFileSync(IDENTITY_FILE, JSON.stringify(data, null, 2));
      this.persistentIdentity = data;
      console.log('[DriverIdentity] 💾 Saved persistent identity:', driverName);
    } catch (err) {
      console.warn('[DriverIdentity] ⚠️ Failed to save persistent identity:', err.message);
    }
  }

  /**
   * Validate which car is the player
   * @param {array} standings - All cars from LMU telemetry
   * @param {object} sessionInfo - Session metadata
   * @param {string} steamId - Authenticated Steam ID (if available)
   * @returns {object} Identified player car or null
   */
  identify(standings, sessionInfo, steamId = null) {
    if (!standings || standings.length === 0) {
      return null;
    }

    // Detect session change - but DON'T reset if we have persistent identity
    const currentFingerprint = this.getSessionFingerprint(sessionInfo);
    if (this.sessionFingerprint !== currentFingerprint) {
      console.log('[DriverIdentity] 🔄 Session changed:', currentFingerprint);
      
      // Only reset the carIndex, keep the driver name if we have persistent identity
      if (this.persistentIdentity) {
        console.log('[DriverIdentity] 🔗 Retaining persistent identity:', this.persistentIdentity.driverName);
        this.identity.carIndex = null;
        this.identity.confidence = 0;
        this.identity.method = 'unidentified';
      } else {
        this.reset();
      }
      this.sessionFingerprint = currentFingerprint;
    }

    // Method 1: Steam ID (HIGHEST CONFIDENCE)
    if (steamId) {
      const steamMatch = standings.find(car => car.steamId === steamId);
      if (steamMatch) {
        const wasUnidentified = this.identity.method === 'unidentified';
        const driverChanged = this.identity.driverName !== steamMatch.driverName;
        
        this.identity = {
          method: 'steam',
          confidence: 100,
          steamId,
          carNumber: steamMatch.carNumber,
          teamName: steamMatch.teamName,
          driverName: steamMatch.driverName,
          pitStall: steamMatch.pitStall,
          carIndex: standings.indexOf(steamMatch),
          lastValidated: Date.now()
        };
        
        // Save for persistence
        this.savePersistentIdentity(steamMatch.driverName, steamMatch.carNumber);
        
        // Only log when identity is first established or changes
        if (wasUnidentified || driverChanged) {
          console.log('[DriverIdentity] ✅ Identified via Steam ID:', steamMatch.driverName);
        }
        
        return steamMatch;
      }
    }

    // Method 2: Persistent driver name (HIGH CONFIDENCE - remembers you across sessions!)
    if (this.persistentIdentity?.driverName) {
      const persistentMatch = standings.find(car => 
        car.driverName === this.persistentIdentity.driverName
      );
      if (persistentMatch) {
        const wasUnidentified = this.identity.method === 'unidentified';
        
        this.identity = {
          method: 'persistent',
          confidence: 95,
          steamId: null,
          carNumber: persistentMatch.carNumber,
          teamName: persistentMatch.teamName,
          driverName: persistentMatch.driverName,
          pitStall: persistentMatch.pitStall,
          carIndex: standings.indexOf(persistentMatch),
          lastValidated: Date.now()
        };
        
        if (wasUnidentified) {
          console.log('[DriverIdentity] ✅ Identified via persistent name:', persistentMatch.driverName);
        }
        
        return persistentMatch;
      }
    }

    // Method 3: Player flag from telemetry (HIGH CONFIDENCE)
    const playerFlag = standings.find(car => car.player === true || car.focus === true);
    if (playerFlag) {
      const wasUnidentified = this.identity.method === 'unidentified';
      const driverChanged = this.identity.driverName !== playerFlag.driverName;
      
      this.identity = {
        method: 'player-flag',
        confidence: 90,
        steamId: steamId,
        carNumber: playerFlag.carNumber,
        teamName: playerFlag.teamName,
        driverName: playerFlag.driverName,
        pitStall: playerFlag.pitStall,
        carIndex: standings.indexOf(playerFlag),
        lastValidated: Date.now()
      };
      
      // Save for persistence
      this.savePersistentIdentity(playerFlag.driverName, playerFlag.carNumber);
      
      if (wasUnidentified || driverChanged) {
        console.log('[DriverIdentity] ✅ Identified via player flag:', playerFlag.driverName);
      }
      
      return playerFlag;
    }

    // Method 4: Car number match from previous session (MEDIUM CONFIDENCE)
    if (this.identity.carNumber) {
      const carNumberMatch = standings.find(car => car.carNumber === this.identity.carNumber);
      if (carNumberMatch) {
        console.log('[DriverIdentity] ⚠️ Using cached car number:', this.identity.carNumber);
        this.identity.confidence = 70;
        this.identity.carIndex = standings.indexOf(carNumberMatch);
        this.identity.lastValidated = Date.now();
        return carNumberMatch;
      }
    }

    // Method 4: Manual selection from stored preference (LOW CONFIDENCE)
    if (this.identity.method === 'manual' && this.identity.carIndex !== null) {
      const manualMatch = standings[this.identity.carIndex];
      if (manualMatch) {
        console.log('[DriverIdentity] ⚠️ Using manual selection:', manualMatch.driverName);
        this.identity.confidence = 50;
        this.identity.lastValidated = Date.now();
        return manualMatch;
      }
    }

    // FALLBACK: Cannot identify - return null and trigger manual selection UI
    console.warn('[DriverIdentity] ❌ Cannot identify player - manual selection required');
    this.identity.method = 'unidentified';
    this.identity.confidence = 0;
    return null;
  }

  /**
   * Manually set player identity
   * @param {number} carIndex - Index in standings array
   * @param {object} car - Car data
   */
  setManual(carIndex, car) {
    this.identity = {
      method: 'manual',
      confidence: 80,
      steamId: null,
      carNumber: car.carNumber,
      teamName: car.teamName,
      driverName: car.driverName,
      pitStall: car.pitStall,
      carIndex: carIndex,
      lastValidated: Date.now()
    };

    // Save for persistence - manual selection should remember you!
    this.savePersistentIdentity(car.driverName, car.carNumber);

    this.validationHistory.push({
      timestamp: Date.now(),
      method: 'manual',
      carNumber: car.carNumber,
      driverName: car.driverName
    });

    console.log('[DriverIdentity] 👤 Manual selection (saved):', car.driverName);
  }

  /**
   * Validate if current identity is still correct
   * @param {object} car - Current car data
   * @returns {boolean} True if identity is valid
   */
  validate(car) {
    if (!car || this.identity.method === 'unidentified') {
      return false;
    }

    // Check for identity drift (car number changed, driver name changed, etc.)
    const drift = {
      carNumber: this.identity.carNumber && car.carNumber !== this.identity.carNumber,
      driverName: this.identity.driverName && car.driverName !== this.identity.driverName,
      teamName: this.identity.teamName && car.teamName !== this.identity.teamName
    };

    if (drift.carNumber || drift.driverName) {
      console.warn('[DriverIdentity] ⚠️ Identity drift detected:', drift);
      this.identity.confidence = Math.max(0, this.identity.confidence - 20);
      
      if (this.identity.confidence < 30) {
        console.error('[DriverIdentity] ❌ Confidence too low - re-identification needed');
        this.reset();
        return false;
      }
    }

    return true;
  }

  /**
   * Validate pit state consistency
   * @param {object} car - Car telemetry
   * @returns {object} Pit state validation
   */
  validatePitState(car) {
    const telemetry = {
      speed: car.carVelocity?.velocity || 0,
      gear: car.gear || 0,
      throttle: car.throttle || 0,
      brake: car.brake || 0,
      pitState: car.pitState || 'None'
    };

    // Detect pit conditions
    const inPitLane = telemetry.pitState !== 'None';
    const stationary = telemetry.speed < 0.5; // Less than 0.5 m/s
    const neutral = telemetry.gear === 0 || telemetry.gear === -1;
    const noInputs = telemetry.throttle < 0.1 && telemetry.brake < 0.1;

    const isPitStop = inPitLane && stationary && neutral && noInputs;
    const isDriving = telemetry.speed > 5; // More than 5 m/s (~18 km/h)

    return {
      inPitLane,
      isPitStop,
      isDriving,
      telemetry,
      consistent: !(isPitStop && isDriving) // Should not be both stopped AND driving
    };
  }

  /**
   * Get session fingerprint for change detection
   * @param {object} sessionInfo - Session metadata
   * @returns {string} Unique session identifier
   */
  getSessionFingerprint(sessionInfo) {
    if (!sessionInfo) return 'unknown';
    
    // FIXED: Only use stable identifiers, avoid Date.now() fallback which changes every call
    // Only reset identity when track or session type actually changes
    const trackName = sessionInfo.TrackName || sessionInfo.trackName || 'unknown';
    const sessionType = sessionInfo.SessionType || sessionInfo.sessionType || 'unknown';
    
    return `${trackName}-${sessionType}`;
  }

  /**
   * Reset identity (new session or validation failed)
   */
  reset() {
    const previous = { ...this.identity };
    
    this.identity = {
      method: 'unidentified',
      confidence: 0,
      steamId: null,
      carNumber: null,
      teamName: null,
      driverName: null,
      pitStall: null,
      carIndex: null,
      lastValidated: null
    };

    if (previous.method !== 'unidentified') {
      this.validationHistory.push({
        timestamp: Date.now(),
        event: 'reset',
        previous
      });
    }
  }

  /**
   * Get current identity status
   * @returns {object} Identity information
   */
  getStatus() {
    return {
      ...this.identity,
      persistentIdentity: this.persistentIdentity,
      needsManualSelection: this.identity.method === 'unidentified',
      validationHistory: this.validationHistory.slice(-10) // Last 10 events
    };
  }

  /**
   * Get debug information
   * @param {array} standings - All cars
   * @returns {object} Debug data
   */
  getDebugInfo(standings) {
    const identifiedCar = this.identity.carIndex !== null ? standings[this.identity.carIndex] : null;
    
    return {
      identity: this.identity,
      sessionFingerprint: this.sessionFingerprint,
      allCars: standings.map((car, idx) => ({
        index: idx,
        driverName: car.driverName,
        carNumber: car.carNumber,
        teamName: car.teamName,
        playerFlag: car.player || car.focus || false,
        steamId: car.steamId || null,
        pitState: car.pitState || 'None',
        position: car.position,
        isIdentified: idx === this.identity.carIndex
      })),
      identifiedCar: identifiedCar ? {
        driverName: identifiedCar.driverName,
        carNumber: identifiedCar.carNumber,
        position: identifiedCar.position,
        pitState: identifiedCar.pitState,
        speed: identifiedCar.carVelocity?.velocity || 0
      } : null
    };
  }
}

module.exports = DriverIdentityValidator;
