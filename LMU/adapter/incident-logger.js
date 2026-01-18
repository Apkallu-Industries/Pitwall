// adapters/lmu/incident-logger.js
// Multiplayer accountability system - captures all driver identities and raw inputs
// Enables post-race analysis, collision detection, and evidence generation

const EventEmitter = require('events');

/**
 * Incident Logger - Records all driver inputs for accountability
 * 
 * Features:
 * - Multi-driver identity tracking
 * - Raw input capture (throttle, brake, steering, etc.)
 * - Collision detection (speed deltas + steering spikes)
 * - Evidence bundle generation for dev submission
 */
class IncidentLogger extends EventEmitter {
  constructor(mongoDb = null) {
    super();
    
    this.mongoDb = mongoDb;
    this.sessionId = null;
    this.isRecording = false;
    
    // Driver registry: driverId -> profile
    this.drivers = new Map();
    
    // Input buffer: stores last N samples per driver for collision detection
    this.inputBuffer = new Map();
    this.bufferSize = 300; // 10 seconds at 30Hz
    
    // Collision detection state
    this.lastCollisionCheck = Date.now();
    this.collisionCheckInterval = 1000; // Check every 1 second
    this.detectedIncidents = [];
    
    console.log('[IncidentLogger] Initialized');
  }
  
  /**
   * Set MongoDB instance
   */
  setMongoDb(db) {
    this.mongoDb = db;
    console.log('[IncidentLogger] MongoDB connected');
  }
  
  /**
   * Start recording session
   */
  async startSession(sessionInfo) {
    this.sessionId = sessionInfo.sessionId || `session-${Date.now()}`;
    this.isRecording = true;
    this.drivers.clear();
    this.inputBuffer.clear();
    this.detectedIncidents = [];
    
    console.log('[IncidentLogger] ✅ Session started:', this.sessionId);
    
    // Store session metadata
    if (this.mongoDb) {
      try {
        await this.mongoDb.collection('incident_sessions').insertOne({
          session_id: this.sessionId,
          track_name: sessionInfo.trackName,
          session_type: sessionInfo.sessionType,
          start_time: new Date(),
          drivers: [],
          total_samples: 0,
          incidents_detected: 0
        });
        console.log('[IncidentLogger] Session metadata stored');
      } catch (err) {
        console.error('[IncidentLogger] Failed to store session:', err.message);
      }
    }
  }
  
  /**
   * Stop recording session
   */
  async stopSession() {
    this.isRecording = false;
    
    if (this.mongoDb) {
      try {
        await this.mongoDb.collection('incident_sessions').updateOne(
          { session_id: this.sessionId },
          { 
            $set: { 
              end_time: new Date(),
              total_drivers: this.drivers.size,
              incidents_detected: this.detectedIncidents.length
            }
          }
        );
        console.log('[IncidentLogger] ✅ Session ended:', this.sessionId);
      } catch (err) {
        console.error('[IncidentLogger] Failed to update session:', err.message);
      }
    }
    
    this.sessionId = null;
  }
  
  /**
   * Register driver identity
   * @param {Object} driver - Driver profile from session metadata
   */
  async registerDriver(driver) {
    if (!this.isRecording) return;
    
    const driverId = driver.driverId || driver.driverName || `driver-${driver.position}`;
    
    // Update driver registry
    this.drivers.set(driverId, {
      driver_id: driverId,
      driver_name: driver.driverName || 'Unknown',
      car_class: driver.carClass || 'Unknown',
      car_model: driver.carModel || 'Unknown',
      car_number: driver.carNumber || null,
      team_name: driver.teamName || null,
      is_player: driver.isPlayer || false,
      steam_id: driver.steamId || null,
      registered_at: new Date()
    });
    
    // Store in MongoDB
    if (this.mongoDb) {
      try {
        await this.mongoDb.collection('incident_drivers').updateOne(
          { 
            session_id: this.sessionId,
            driver_id: driverId
          },
          {
            $set: {
              ...this.drivers.get(driverId),
              session_id: this.sessionId
            }
          },
          { upsert: true }
        );
        
        console.log(`[IncidentLogger] 👤 Registered: ${driver.driverName} (${driver.carClass} - ${driver.carModel})`);
      } catch (err) {
        console.error('[IncidentLogger] Failed to register driver:', err.message);
      }
    }
  }
  
  /**
   * Log raw input sample for a driver
   * @param {Object} input - Telemetry input data
   */
  async logInput(input) {
    if (!this.isRecording || !this.sessionId) return;
    
    const driverId = input.driverId || input.driverName || 'Unknown';
    
    // Ensure driver is registered
    if (!this.drivers.has(driverId)) {
      await this.registerDriver({
        driverId,
        driverName: input.driverName || driverId,
        carClass: input.carClass || 'Unknown',
        carModel: input.carModel || 'Unknown',
        carNumber: input.carNumber || null,
        isPlayer: input.isPlayer || false
      });
    }
    
    const inputSample = {
      driver_id: driverId,
      lap: input.lap || 0,
      lap_distance: input.lapDistance || 0,
      timestamp: new Date(input.timestamp || Date.now()),
      
      // Raw inputs
      throttle: input.throttle || 0,
      brake: input.brake || 0,
      steering: input.steering || 0,
      clutch: input.clutch || 0,
      
      // Vehicle state
      rpm: input.rpm || 0,
      gear: input.gear || 0,
      speed_kmh: input.speedKmh || 0,
      
      // Position & orientation
      position: input.position || { x: 0, y: 0, z: 0 },
      velocity: input.velocity || { x: 0, y: 0, z: 0 },
      orientation: input.orientation || { pitch: 0, yaw: 0, roll: 0 },
      
      // Additional data for collision detection
      speed_delta: 0, // Will be calculated from buffer
      steering_rate: 0 // Will be calculated from buffer
    };
    
    // Add to ring buffer for collision detection
    if (!this.inputBuffer.has(driverId)) {
      this.inputBuffer.set(driverId, []);
    }
    
    const buffer = this.inputBuffer.get(driverId);
    buffer.push(inputSample);
    
    // Trim buffer to size
    if (buffer.length > this.bufferSize) {
      buffer.shift();
    }
    
    // Calculate deltas if we have history
    if (buffer.length >= 2) {
      const prev = buffer[buffer.length - 2];
      inputSample.speed_delta = inputSample.speed_kmh - prev.speed_kmh;
      inputSample.steering_rate = Math.abs(inputSample.steering - prev.steering);
    }
    
    // Store in MongoDB (batch every 30 samples or 1 second)
    if (this.mongoDb && buffer.length % 30 === 0) {
      try {
        // Batch insert last 30 samples
        const samplesToInsert = buffer.slice(-30).map(s => ({
          session_id: this.sessionId,
          ...s
        }));
        
        await this.mongoDb.collection('incident_inputs').insertMany(samplesToInsert);
      } catch (err) {
        console.error('[IncidentLogger] Failed to store inputs:', err.message);
      }
    }
    
    // Periodic collision detection
    if (Date.now() - this.lastCollisionCheck > this.collisionCheckInterval) {
      this.detectCollisions();
      this.lastCollisionCheck = Date.now();
    }
  }
  
  /**
   * Detect potential collisions across all drivers
   */
  detectCollisions() {
    const now = Date.now();
    const window = 500; // 500ms window for collision detection
    
    // Get all recent inputs
    const recentInputs = [];
    for (const [driverId, buffer] of this.inputBuffer.entries()) {
      const recent = buffer.filter(s => 
        (now - s.timestamp.getTime()) < window
      );
      
      if (recent.length > 0) {
        recentInputs.push({
          driverId,
          samples: recent,
          avgSpeed: recent.reduce((sum, s) => sum + s.speed_kmh, 0) / recent.length,
          maxSpeedDelta: Math.max(...recent.map(s => Math.abs(s.speed_delta || 0))),
          maxSteeringRate: Math.max(...recent.map(s => s.steering_rate || 0))
        });
      }
    }
    
    // Collision detection heuristics:
    // 1. Sudden speed drop (>20 km/h in one sample)
    // 2. Steering spike (>0.3 steering rate)
    // 3. Multiple drivers affected simultaneously
    
    const collisionThreshold = {
      speedDrop: -20, // km/h
      steeringSpike: 0.3 // normalized
    };
    
    const suspects = recentInputs.filter(d => 
      d.maxSpeedDelta < collisionThreshold.speedDrop ||
      d.maxSteeringRate > collisionThreshold.steeringSpike
    );
    
    if (suspects.length >= 2) {
      // Potential multi-car incident
      const incident = {
        incident_id: `incident-${Date.now()}`,
        session_id: this.sessionId,
        timestamp: new Date(),
        type: 'collision',
        severity: suspects.length >= 3 ? 'major' : 'minor',
        drivers_involved: suspects.map(s => ({
          driver_id: s.driverId,
          driver_name: this.drivers.get(s.driverId)?.driver_name || s.driverId,
          avg_speed: s.avgSpeed.toFixed(2),
          speed_delta: s.maxSpeedDelta.toFixed(2),
          steering_rate: s.maxSteeringRate.toFixed(3)
        })),
        evidence_window: {
          start: new Date(now - window),
          end: new Date(now)
        }
      };
      
      this.detectedIncidents.push(incident);
      this.emit('incidentDetected', incident);
      
      console.log(`[IncidentLogger] 🚨 COLLISION DETECTED: ${suspects.length} drivers involved`);
      
      // Store in MongoDB
      if (this.mongoDb) {
        this.mongoDb.collection('incidents').insertOne(incident)
          .catch(err => console.error('[IncidentLogger] Failed to store incident:', err.message));
      }
    }
  }
  
  /**
   * Generate evidence bundle for a specific incident
   * @param {string} incidentId - Incident ID
   * @returns {Object} Evidence bundle
   */
  async generateEvidenceBundle(incidentId) {
    if (!this.mongoDb) {
      throw new Error('MongoDB not available');
    }
    
    try {
      // Fetch incident
      const incident = await this.mongoDb.collection('incidents').findOne({
        incident_id: incidentId
      });
      
      if (!incident) {
        throw new Error(`Incident ${incidentId} not found`);
      }
      
      // Fetch driver profiles
      const driverIds = incident.drivers_involved.map(d => d.driver_id);
      const drivers = await this.mongoDb.collection('incident_drivers').find({
        session_id: incident.session_id,
        driver_id: { $in: driverIds }
      }).toArray();
      
      // Fetch raw inputs in evidence window
      const inputs = await this.mongoDb.collection('incident_inputs').find({
        session_id: incident.session_id,
        driver_id: { $in: driverIds },
        timestamp: {
          $gte: incident.evidence_window.start,
          $lte: incident.evidence_window.end
        }
      }).sort({ timestamp: 1 }).toArray();
      
      // Build evidence bundle
      const bundle = {
        incident_id: incidentId,
        session_id: incident.session_id,
        timestamp: incident.timestamp,
        type: incident.type,
        severity: incident.severity,
        drivers: drivers.map(d => ({
          id: d.driver_id,
          name: d.driver_name,
          car: `${d.car_class} - ${d.car_model}`,
          team: d.team_name,
          is_player: d.is_player,
          steam_id: d.steam_id
        })),
        telemetry: inputs.map(i => ({
          driver_id: i.driver_id,
          timestamp: i.timestamp,
          lap: i.lap,
          lap_distance: i.lap_distance,
          inputs: {
            throttle: i.throttle,
            brake: i.brake,
            steering: i.steering,
            clutch: i.clutch
          },
          state: {
            rpm: i.rpm,
            gear: i.gear,
            speed_kmh: i.speed_kmh,
            speed_delta: i.speed_delta
          },
          position: i.position,
          velocity: i.velocity
        })),
        summary: {
          total_samples: inputs.length,
          duration_ms: incident.evidence_window.end - incident.evidence_window.start,
          drivers_count: driverIds.length
        }
      };
      
      console.log(`[IncidentLogger] 📦 Evidence bundle generated: ${incidentId}`);
      
      return bundle;
    } catch (err) {
      console.error('[IncidentLogger] Failed to generate evidence:', err.message);
      throw err;
    }
  }
  
  /**
   * Export evidence bundle to JSON file
   * @param {string} incidentId - Incident ID
   * @param {string} filepath - Output file path
   */
  async exportEvidenceBundle(incidentId, filepath) {
    const fs = require('fs').promises;
    const bundle = await this.generateEvidenceBundle(incidentId);
    await fs.writeFile(filepath, JSON.stringify(bundle, null, 2), 'utf8');
    console.log(`[IncidentLogger] 📄 Evidence exported: ${filepath}`);
    return filepath;
  }
  
  /**
   * Get all incidents for current session
   * @returns {Array} List of incidents
   */
  getSessionIncidents() {
    return this.detectedIncidents;
  }
  
  /**
   * Get statistics for current session
   * @returns {Object} Session stats
   */
  getSessionStats() {
    const totalSamples = Array.from(this.inputBuffer.values())
      .reduce((sum, buffer) => sum + buffer.length, 0);
    
    return {
      session_id: this.sessionId,
      is_recording: this.isRecording,
      total_drivers: this.drivers.size,
      total_samples: totalSamples,
      incidents_detected: this.detectedIncidents.length,
      drivers: Array.from(this.drivers.values())
    };
  }
}

module.exports = IncidentLogger;
