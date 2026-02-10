// adapters/lmu/incident-analyzer.js
// AI-powered malicious behavior detection for post-race analysis
// Analyzes driver inputs to identify brake-checking, dive-bombing, blocking, etc.

const EventEmitter = require('events');

/**
 * Incident Analyzer - Post-race AI analysis for malicious driving behavior
 * 
 * Features:
 * - Brake-check detection (formation laps + straights)
 * - Dive-bomb identification (late braking into rivals)
 * - Blocking/weaving analysis (excessive steering on straights)
 * - Intentional collision scoring
 * - Pit maneuver detection (yaw-based intentional steering into rivals)
 * - Unsafe rejoin detection (lap 1 chaos + adrenaline-driven position defense)
 * - Disabled car behavior (stationary blocking + dangerous reversing)
 * - Evidence bundle generation with confidence scores
 */
class IncidentAnalyzer extends EventEmitter {
  constructor(mongoDb = null) {
    super();
    
    this.mongoDb = mongoDb;
    
    // Detection thresholds
    this.thresholds = {
      // Brake-check detection
      brakeCheck: {
        brakeIntensity: 0.8,        // Brake > 80%
        minSpeed: 80,                // Above 80 km/h
        throttleBeforeBrake: 0.5,    // Was accelerating
        repeatWindow: 10000,         // 10 seconds for repeat detection
        minRepeats: 2                // Flag after 2+ occurrences
      },
      
      // Dive-bomb detection
      diveBomb: {
        lateApexBraking: 0.9,        // Brake > 90% very late
        proximityThreshold: 10,       // Within 10m of another car
        speedDifferential: 30,        // 30+ km/h faster than car ahead
        cornerEntry: true             // Must be in corner entry zone
      },
      
      // Blocking/weaving detection
      blocking: {
        steeringOscillation: 0.3,    // Steering changes > 30%
        oscillationCount: 3,          // 3+ direction changes
        timeWindow: 2000,             // Within 2 seconds
        straightOnly: true            // Only flag on straights
      },
      
      // Intentional collision
      collision: {
        steeringIntoRival: 0.4,      // Steering toward rival
        maintainThrottle: 0.3,        // Not lifting off
        speedDelta: -15,              // Sudden deceleration
        proximityThreshold: 5         // Very close to rival
      },
      
      // Pit maneuver / intentional steering into rivals
      pitManeuver: {
        proximityThreshold: 3,        // Very close (< 3m)
        yawDeltaThreshold: 15,        // 15+ degree heading change toward rival
        steeringInput: 0.3,           // Active steering input
        speedThreshold: 50,           // Above 50 km/h
        contactWindow: 1000           // 1 second window for contact
      },
      
      // Unsafe rejoin detection
      unsafeRejoin: {
        offTrackThreshold: 2.0,       // Distance from racing line (meters)
        rejoinYawThreshold: 30,       // 30+ degree angle across track
        speedDifferential: 30,        // 30+ km/h slower than traffic
        proximityThreshold: 20,       // Within 20m of another car
        impededBraking: 0.3,          // Traffic had to brake > 30%
        impededSteering: 0.3,         // Traffic had to steer > 30%
        lap1Window: 30000             // First 30 seconds = lap 1 chaos
      },
      
      // Disabled car behavior (stationary blocking + unsafe reverse)
      disabledCarBehavior: {
        stationaryThreshold: 5,       // Speed < 5 km/h = stationary
        stationaryDuration: 10000,    // 10+ seconds stationary = disabled
        reverseGear: -1,              // Gear -1 = reverse
        crossTrackYaw: 60,            // 60+ degree yaw change = crossing track
        proximityThreshold: 20,       // Within 20m of traffic
        trafficSpeed: 100,            // Traffic > 100 km/h (racing speed)
        yellowFlagDuration: 15000     // 15+ seconds yellow = persistent blocking
      }
    };
    
    console.log('[IncidentAnalyzer] Initialized with detection thresholds');
  }
  
  /**
   * Set MongoDB instance
   */
  setMongoDb(db) {
    this.mongoDb = db;
    console.log('[IncidentAnalyzer] MongoDB connected');
  }
  
  /**
   * Analyze a completed session for malicious behavior
   * @param {string} sessionId - Session to analyze
   * @returns {Object} Analysis report with flagged incidents
   */
  async analyzeSession(sessionId) {
    if (!this.mongoDb) {
      throw new Error('MongoDB not available');
    }
    
    console.log(`[IncidentAnalyzer] 🔍 Analyzing session: ${sessionId}`);
    
    try {
      // Fetch session metadata
      const session = await this.mongoDb.collection('incident_sessions').findOne({
        session_id: sessionId
      });
      
      if (!session) {
        throw new Error(`Session ${sessionId} not found`);
      }
      
      // Fetch all drivers in session
      const drivers = await this.mongoDb.collection('incident_drivers').find({
        session_id: sessionId
      }).toArray();
      
      console.log(`[IncidentAnalyzer] Found ${drivers.length} drivers to analyze`);
      
      // Analyze each driver
      const driverReports = [];
      
      for (const driver of drivers) {
        const report = await this.analyzeDriver(sessionId, driver.driver_id, driver.steam_id);
        if (report.incidents.length > 0 || report.suspiciousPatterns.length > 0) {
          driverReports.push(report);
        }
      }
      
      // Generate summary
      const summary = {
        session_id: sessionId,
        track_name: session.track_name,
        session_type: session.session_type,
        analyzed_drivers: drivers.length,
        flagged_drivers: driverReports.length,
        total_incidents: driverReports.reduce((sum, r) => sum + r.incidents.length, 0),
        timestamp: new Date(),
        reports: driverReports
      };
      
      // Store analysis results
      await this.mongoDb.collection('incident_analysis').insertOne(summary);
      
      console.log(`[IncidentAnalyzer] ✅ Analysis complete: ${summary.flagged_drivers}/${summary.analyzed_drivers} drivers flagged`);
      
      this.emit('analysisComplete', summary);
      
      return summary;
    } catch (err) {
      console.error('[IncidentAnalyzer] Analysis failed:', err.message);
      throw err;
    }
  }
  
  /**
   * Analyze individual driver's behavior
   * @param {string} sessionId - Session ID
   * @param {string} driverId - Driver ID
   * @param {string} steamId - Steam ID
   * @returns {Object} Driver analysis report
   */
  async analyzeDriver(sessionId, driverId, steamId) {
    const incidents = [];
    const suspiciousPatterns = [];
    
    // Fetch driver's inputs for this session
    const inputs = await this.mongoDb.collection('incident_inputs').find({
      session_id: sessionId,
      driver_id: driverId
    }).sort({ timestamp: 1 }).toArray();
    
    if (inputs.length === 0) {
      return {
        driver_id: driverId,
        steam_id: steamId,
        incidents: [],
        suspiciousPatterns: [],
        confidence: 0
      };
    }
    
    // 1. Detect brake-checking
    const brakeChecks = this.detectBrakeChecking(inputs);
    incidents.push(...brakeChecks);
    
    // 2. Detect dive-bombing
    const diveBombs = this.detectDiveBombing(inputs);
    incidents.push(...diveBombs);
    
    // 3. Detect blocking/weaving
    const blocking = this.detectBlocking(inputs);
    incidents.push(...blocking);
    
    // 4. Analyze collision involvement
    const collisions = await this.analyzeCollisionIntent(sessionId, driverId, inputs);
    incidents.push(...collisions);
    
    // 5. Detect pit maneuvers and intentional steering into rivals
    const pitManeuvers = await this.detectPitManeuver(sessionId, driverId, inputs);
    incidents.push(...pitManeuvers);
    
    // 6. Detect unsafe rejoins after offs
    const unsafeRejoins = await this.detectUnsafeRejoin(sessionId, driverId, inputs);
    incidents.push(...unsafeRejoins);
    
    // 7. Detect disabled car behavior (stationary blocking + unsafe reverse)
    const disabledCarIncidents = await this.detectDisabledCarBehavior(sessionId, driverId, inputs);
    incidents.push(...disabledCarIncidents);
    
    // 8. Detect suspicious patterns
    suspiciousPatterns.push(...this.detectSuspiciousPatterns(inputs));
    
    // Calculate overall malicious behavior confidence
    const confidence = this.calculateMaliceScore(incidents, suspiciousPatterns);
    
    return {
      driver_id: driverId,
      steam_id: steamId,
      incidents,
      suspiciousPatterns,
      confidence,
      total_samples: inputs.length
    };
  }
  
  /**
   * Detect brake-checking behavior
   */
  detectBrakeChecking(inputs) {
    const incidents = [];
    const brakeEvents = [];
    
    for (let i = 1; i < inputs.length; i++) {
      const prev = inputs[i - 1];
      const curr = inputs[i];
      
      // Look for sudden brake application after throttle
      if (
        prev.throttle > this.thresholds.brakeCheck.throttleBeforeBrake &&
        curr.brake > this.thresholds.brakeCheck.brakeIntensity &&
        curr.speed_kmh > this.thresholds.brakeCheck.minSpeed &&
        prev.brake < 0.2
      ) {
        brakeEvents.push({
          timestamp: curr.timestamp,
          speed: curr.speed_kmh,
          brake: curr.brake,
          throttle: prev.throttle,
          lap: curr.lap,
          lap_distance: curr.lap_distance
        });
      }
    }
    
    // Check for repeated brake events (brake-checking pattern)
    for (let i = 0; i < brakeEvents.length - 1; i++) {
      const event1 = brakeEvents[i];
      const event2 = brakeEvents[i + 1];
      
      const timeDiff = event2.timestamp.getTime() - event1.timestamp.getTime();
      
      if (timeDiff < this.thresholds.brakeCheck.repeatWindow) {
        incidents.push({
          type: 'brake_check',
          severity: 'high',
          confidence: 85,
          description: 'Repeated brake application on straight/formation lap',
          timestamp: event1.timestamp,
          lap: event1.lap,
          evidence: {
            event1: event1,
            event2: event2,
            timeBetween: timeDiff
          },
          recommendation: 'Report for malicious driving - brake checking'
        });
      }
    }
    
    return incidents;
  }
  
  /**
   * Detect dive-bombing (late aggressive braking into corners)
   */
  detectDiveBombing(inputs) {
    const incidents = [];
    
    // TODO: Requires corner detection from track map
    // For now, detect very late, very hard braking events
    
    for (let i = 2; i < inputs.length; i++) {
      const curr = inputs[i];
      const prev = inputs[i - 1];
      const prev2 = inputs[i - 2];
      
      // Very late, very hard braking
      if (
        curr.brake > this.thresholds.diveBomb.lateApexBraking &&
        prev.brake < 0.3 &&
        prev2.brake < 0.3 &&
        curr.speed_kmh > 100 &&
        curr.speed_delta < -20
      ) {
        incidents.push({
          type: 'dive_bomb',
          severity: 'medium',
          confidence: 65,
          description: 'Very late aggressive braking, potential dive-bomb',
          timestamp: curr.timestamp,
          lap: curr.lap,
          evidence: {
            speed: curr.speed_kmh,
            brake: curr.brake,
            speed_delta: curr.speed_delta
          },
          recommendation: 'Review for aggressive driving'
        });
      }
    }
    
    return incidents;
  }
  
  /**
   * Detect blocking/weaving on straights
   */
  detectBlocking(inputs) {
    const incidents = [];
    
    // Look for rapid steering oscillations on straights
    for (let i = 3; i < inputs.length; i++) {
      const window = inputs.slice(i - 3, i + 1);
      
      // Check if on straight (low steering required, high speed)
      const avgSpeed = window.reduce((sum, s) => sum + s.speed_kmh, 0) / window.length;
      
      if (avgSpeed > 150) { // Likely on straight
        // Count steering direction changes
        let directionChanges = 0;
        for (let j = 1; j < window.length; j++) {
          if (Math.sign(window[j].steering) !== Math.sign(window[j - 1].steering)) {
            directionChanges++;
          }
        }
        
        // Flag if excessive weaving
        if (directionChanges >= this.thresholds.blocking.oscillationCount) {
          const maxSteering = Math.max(...window.map(s => Math.abs(s.steering)));
          
          if (maxSteering > this.thresholds.blocking.steeringOscillation) {
            incidents.push({
              type: 'blocking_weaving',
              severity: 'medium',
              confidence: 70,
              description: 'Excessive weaving on straight, potential blocking',
              timestamp: window[0].timestamp,
              lap: window[0].lap,
              evidence: {
                directionChanges,
                maxSteering,
                avgSpeed
              },
              recommendation: 'Review for blocking behavior'
            });
          }
        }
      }
    }
    
    return incidents;
  }
  
  /**
   * Analyze collision intent by comparing with other drivers
   */
  async analyzeCollisionIntent(sessionId, driverId, inputs) {
    const incidents = [];
    
    // Fetch stored collision incidents for this driver
    const collisions = await this.mongoDb.collection('incidents').find({
      session_id: sessionId,
      'drivers_involved.driver_id': driverId
    }).toArray();
    
    for (const collision of collisions) {
      // Find driver's inputs around collision time
      const collisionTime = collision.timestamp.getTime();
      const windowStart = new Date(collisionTime - 500);
      const windowEnd = new Date(collisionTime + 500);
      
      const relevantInputs = inputs.filter(i => 
        i.timestamp >= windowStart && i.timestamp <= windowEnd
      );
      
      if (relevantInputs.length > 0) {
        // Analyze behavior during collision
        const maintainedThrottle = relevantInputs.some(i => i.throttle > 0.3);
        const suddenSteering = relevantInputs.some(i => Math.abs(i.steering_rate || 0) > 0.4);
        const noAvoidance = relevantInputs.every(i => i.brake < 0.3);
        
        let confidence = 50; // Base confidence
        
        if (maintainedThrottle) confidence += 15;
        if (suddenSteering) confidence += 15;
        if (noAvoidance) confidence += 20;
        
        if (confidence > 70) {
          incidents.push({
            type: 'intentional_collision',
            severity: 'high',
            confidence,
            description: 'Collision with signs of intentional contact',
            timestamp: collision.timestamp,
            lap: relevantInputs[0]?.lap || 0,
            evidence: {
              maintainedThrottle,
              suddenSteering,
              noAvoidance,
              collision_id: collision.incident_id,
              other_drivers: collision.drivers_involved.filter(d => d.driver_id !== driverId)
            },
            recommendation: 'Report for intentional collision'
          });
        }
      }
    }
    
    return incidents;
  }
  
  /**
   * Detect pit maneuvers - intentional steering into rival cars
   * Analyzes yaw angle changes and proximity to detect deliberate contact
   */
  async detectPitManeuver(sessionId, driverId, inputs) {
    const incidents = [];
    
    if (!this.mongoDb) {
      return incidents;
    }
    
    // Fetch all drivers in this session to compare positions/yaw
    const allDrivers = await this.mongoDb.collection('incident_drivers').find({
      session_id: sessionId
    }).toArray();
    
    // Fetch inputs for all other drivers to compare proximity and heading
    const otherDriverIds = allDrivers
      .filter(d => d.driver_id !== driverId)
      .map(d => d.driver_id);
    
    if (otherDriverIds.length === 0) {
      return incidents; // No other drivers to analyze
    }
    
    // Group inputs by timestamp windows for proximity detection
    for (let i = 2; i < inputs.length; i++) {
      const curr = inputs[i];
      const prev = inputs[i - 1];
      const prev2 = inputs[i - 2];
      
      // Skip if no orientation data
      if (!curr.orientation || !prev.orientation || !prev2.orientation) {
        continue;
      }
      
      // Check if driver has active steering input
      const hasSteeringInput = Math.abs(curr.steering) > this.thresholds.pitManeuver.steeringInput;
      
      if (!hasSteeringInput || curr.speed_kmh < this.thresholds.pitManeuver.speedThreshold) {
        continue;
      }
      
      // Calculate yaw change (heading change)
      const yawChange = Math.abs(curr.orientation.yaw - prev2.orientation.yaw);
      
      if (yawChange < this.thresholds.pitManeuver.yawDeltaThreshold) {
        continue; // Not enough heading change
      }
      
      // Find nearby drivers at this timestamp
      const timeWindow = 100; // 100ms tolerance
      const windowStart = new Date(curr.timestamp.getTime() - timeWindow);
      const windowEnd = new Date(curr.timestamp.getTime() + timeWindow);
      
      // Fetch nearby driver positions
      const nearbyInputs = await this.mongoDb.collection('incident_inputs').find({
        session_id: sessionId,
        driver_id: { $in: otherDriverIds },
        timestamp: { $gte: windowStart, $lte: windowEnd }
      }).toArray();
      
      // Check proximity to each nearby driver
      for (const otherInput of nearbyInputs) {
        if (!otherInput.position || !otherInput.orientation) {
          continue;
        }
        
        // Calculate 3D distance
        const dx = curr.position.x - otherInput.position.x;
        const dy = curr.position.y - otherInput.position.y;
        const dz = curr.position.z - otherInput.position.z;
        const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
        
        if (distance > this.thresholds.pitManeuver.proximityThreshold) {
          continue; // Not close enough
        }
        
        // Calculate if steering is toward the other car
        // Vector from current car to other car
        const toRival = Math.atan2(dz, dx) * (180 / Math.PI);
        const currentHeading = curr.orientation.yaw;
        
        // Normalize angles to -180 to 180
        const normalizeAngle = (angle) => {
          while (angle > 180) angle -= 360;
          while (angle < -180) angle += 360;
          return angle;
        };
        
        const headingDiff = Math.abs(normalizeAngle(toRival - currentHeading));
        
        // If heading is changing toward rival (within 45 degrees)
        const isSteeringTowardRival = headingDiff < 45;
        
        if (!isSteeringTowardRival) {
          continue;
        }
        
        // Check if other driver is maintaining course (not avoiding)
        const otherDriverSteering = Math.abs(otherInput.steering || 0);
        const victimNotAvoiding = otherDriverSteering < 0.4;
        
        // Calculate confidence based on evidence
        let confidence = 60; // Base confidence for proximity + steering
        
        if (yawChange > 25) confidence += 15; // Aggressive heading change
        if (curr.steering * prev.steering > 0) confidence += 10; // Sustained steering input
        if (victimNotAvoiding) confidence += 10; // Victim was on racing line
        if (distance < 2) confidence += 5; // Very close contact
        
        // High confidence = pit maneuver detected
        if (confidence > 70) {
          // Get driver info for evidence
          const otherDriver = allDrivers.find(d => d.driver_id === otherInput.driver_id);
          
          incidents.push({
            type: 'pit_maneuver',
            severity: 'high',
            confidence,
            description: 'Intentional steering into rival car (pit maneuver)',
            timestamp: curr.timestamp,
            lap: curr.lap,
            evidence: {
              distance_m: distance.toFixed(2),
              yaw_change_degrees: yawChange.toFixed(1),
              steering_input: curr.steering.toFixed(2),
              speed_kmh: curr.speed_kmh.toFixed(1),
              heading_to_rival_deg: headingDiff.toFixed(1),
              victim_driver_id: otherInput.driver_id,
              victim_steam_id: otherDriver?.steam_id || 'unknown',
              victim_not_avoiding: victimNotAvoiding,
              sustained_steering: curr.steering * prev.steering > 0,
              orientation: {
                attacker_yaw: curr.orientation.yaw.toFixed(1),
                victim_yaw: otherInput.orientation.yaw.toFixed(1),
                angle_to_victim: toRival.toFixed(1)
              }
            },
            recommendation: 'Report immediately - deliberate contact detected'
          });
          
          console.log(`[IncidentAnalyzer] 🚨 Pit maneuver detected: ${driverId} → ${otherInput.driver_id} (confidence: ${confidence}%)`);
        }
      }
    }
    
    return incidents;
  }
  
  /**
   * Detect unsafe rejoins after off-track excursions
   * Enforces the fundamental rule: "Your responsibility. Rejoin safely or accept penalty."
   * 
   * Detects:
   * - Cutting across racing line at sharp angles
   * - Rejoining into traffic without waiting
   * - Forcing other cars to brake/steer suddenly
   * - Lap 1 chaos rejoins (adrenaline-driven position defense)
   */
  async detectUnsafeRejoin(sessionId, driverId, inputs) {
    const incidents = [];
    
    if (!this.mongoDb) {
      return incidents;
    }
    
    // Fetch all drivers in this session for proximity analysis
    const allDrivers = await this.mongoDb.collection('incident_drivers').find({
      session_id: sessionId
    }).toArray();
    
    const otherDriverIds = allDrivers
      .filter(d => d.driver_id !== driverId)
      .map(d => d.driver_id);
    
    if (otherDriverIds.length === 0) {
      return incidents; // Solo session, no traffic to impede
    }
    
    // Analyze driver's inputs for rejoin patterns
    for (let i = 10; i < inputs.length; i++) {
      const curr = inputs[i];
      const prev10 = inputs[i - 10]; // 10 frames ago (~333ms)
      
      // Skip if no orientation or position data
      if (!curr.orientation || !curr.position || !prev10.position) {
        continue;
      }
      
      // Calculate yaw change (rejoin angle)
      const yawChange = Math.abs(curr.orientation.yaw - prev10.orientation.yaw);
      
      // Check for sudden speed increase (rejoining after slow/stopped)
      const speedIncrease = curr.speed_kmh - prev10.speed_kmh;
      const wasSlowOrStopped = prev10.speed_kmh < 30;
      const isAccelerating = speedIncrease > 20;
      
      // Pattern: Driver was slow/stopped, now accelerating with sharp yaw change
      const potentialRejoin = wasSlowOrStopped && isAccelerating && yawChange > this.thresholds.unsafeRejoin.rejoinYawThreshold;
      
      if (!potentialRejoin) {
        continue;
      }
      
      // Check if this is lap 1 (higher scrutiny for chaos rejoins)
      const isLap1 = curr.lap === 0 || curr.lap === 1;
      const sessionStart = new Date(curr.timestamp.getTime() - (i * 33)); // Estimate session start
      const timeSinceStart = curr.timestamp.getTime() - sessionStart.getTime();
      const isLap1Chaos = timeSinceStart < this.thresholds.unsafeRejoin.lap1Window;
      
      // Find nearby traffic at this moment
      const timeWindow = 200; // 200ms tolerance
      const windowStart = new Date(curr.timestamp.getTime() - timeWindow);
      const windowEnd = new Date(curr.timestamp.getTime() + timeWindow);
      
      const nearbyTraffic = await this.mongoDb.collection('incident_inputs').find({
        session_id: sessionId,
        driver_id: { $in: otherDriverIds },
        timestamp: { $gte: windowStart, $lte: windowEnd }
      }).toArray();
      
      // Check if rejoin impeded traffic
      let impededDrivers = [];
      
      for (const traffic of nearbyTraffic) {
        if (!traffic.position || !traffic.orientation) {
          continue;
        }
        
        // Calculate 3D distance to traffic
        const dx = curr.position.x - traffic.position.x;
        const dy = curr.position.y - traffic.position.y;
        const dz = curr.position.z - traffic.position.z;
        const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
        
        if (distance > this.thresholds.unsafeRejoin.proximityThreshold) {
          continue; // Not close enough to impede
        }
        
        // Check if traffic was faster (rejoiner cut into faster traffic)
        const speedDiff = traffic.speed_kmh - curr.speed_kmh;
        
        // Check if traffic had to react (brake or steer suddenly)
        // Fetch traffic's next few samples to see if they reacted
        const trafficReaction = await this.mongoDb.collection('incident_inputs').find({
          session_id: sessionId,
          driver_id: traffic.driver_id,
          timestamp: { 
            $gte: traffic.timestamp, 
            $lte: new Date(traffic.timestamp.getTime() + 500) // 500ms window
          }
        }).sort({ timestamp: 1 }).limit(15).toArray();
        
        let hadToBrake = false;
        let hadToSteer = false;
        
        if (trafficReaction.length >= 2) {
          for (let j = 1; j < trafficReaction.length; j++) {
            const reactionSample = trafficReaction[j];
            const prevSample = trafficReaction[j - 1];
            
            // Check for sudden braking
            if (reactionSample.brake > this.thresholds.unsafeRejoin.impededBraking && 
                prevSample.brake < 0.2) {
              hadToBrake = true;
            }
            
            // Check for sudden steering input
            const steeringChange = Math.abs(reactionSample.steering - prevSample.steering);
            if (steeringChange > this.thresholds.unsafeRejoin.impededSteering) {
              hadToSteer = true;
            }
          }
        }
        
        // If traffic reacted, this is an impeding rejoin
        if (hadToBrake || hadToSteer) {
          const trafficDriver = allDrivers.find(d => d.driver_id === traffic.driver_id);
          
          impededDrivers.push({
            driver_id: traffic.driver_id,
            steam_id: trafficDriver?.steam_id || 'unknown',
            driver_name: trafficDriver?.driver_name || traffic.driver_id,
            distance_m: distance.toFixed(2),
            speed_differential: speedDiff.toFixed(1),
            had_to_brake: hadToBrake,
            had_to_steer: hadToSteer,
            traffic_speed: traffic.speed_kmh.toFixed(1),
            rejoiner_speed: curr.speed_kmh.toFixed(1)
          });
        }
      }
      
      // If we impeded at least one driver, flag as unsafe rejoin
      if (impededDrivers.length > 0) {
        let confidence = 60; // Base confidence
        
        if (yawChange > 45) confidence += 15;        // Sharp angle across track
        if (impededDrivers.length > 1) confidence += 10; // Multiple cars affected
        if (isLap1 || isLap1Chaos) confidence += 10; // Lap 1 adrenaline rejoin
        if (impededDrivers.some(d => d.had_to_brake)) confidence += 10; // Forced braking
        if (impededDrivers.some(d => d.speed_differential > 50)) confidence += 5; // Big speed gap
        
        incidents.push({
          type: 'unsafe_rejoin',
          severity: impededDrivers.length > 1 ? 'high' : 'medium',
          confidence,
          description: isLap1 || isLap1Chaos 
            ? 'Lap 1 unsafe rejoin - blocked traffic after off (adrenaline defense)'
            : 'Unsafe rejoin - cut across racing line into traffic',
          timestamp: curr.timestamp,
          lap: curr.lap,
          evidence: {
            yaw_change_degrees: yawChange.toFixed(1),
            speed_increase: speedIncrease.toFixed(1),
            was_stopped: wasSlowOrStopped,
            rejoin_angle: yawChange > 45 ? 'sharp_cut' : 'angled_merge',
            impeded_drivers_count: impededDrivers.length,
            impeded_drivers: impededDrivers,
            is_lap1_chaos: isLap1 || isLap1Chaos,
            position: {
              x: curr.position.x.toFixed(2),
              z: curr.position.z.toFixed(2)
            },
            orientation: {
              yaw: curr.orientation.yaw.toFixed(1)
            }
          },
          recommendation: isLap1 || isLap1Chaos
            ? 'Penalize - Lap 1 unsafe rejoin (your responsibility regardless of fault)'
            : 'Penalize - Unsafe rejoin impeded traffic (wait or skirt track edge)'
        });
        
        console.log(`[IncidentAnalyzer] 🚨 Unsafe rejoin detected: ${driverId} impeded ${impededDrivers.length} driver(s) (confidence: ${confidence}%)`);
      }
    }
    
    return incidents;
  }
  
  /**
   * Detect disabled car behavior - stationary blocking and unsafe reversing
   * Enforces FIA/sim racing rules: "Remove yourself from racing surface or pit immediately"
   * 
   * Detects:
   * - Cars stationary on/near racing line causing persistent yellows
   * - Reversing across track into live traffic
   * - Cross-track movement while disabled
   * - Blocking racing line without attempting to clear
   */
  async detectDisabledCarBehavior(sessionId, driverId, inputs) {
    const incidents = [];
    
    if (!this.mongoDb) {
      return incidents;
    }
    
    // Fetch all drivers for proximity analysis
    const allDrivers = await this.mongoDb.collection('incident_drivers').find({
      session_id: sessionId
    }).toArray();
    
    const otherDriverIds = allDrivers
      .filter(d => d.driver_id !== driverId)
      .map(d => d.driver_id);
    
    if (otherDriverIds.length === 0) {
      return incidents; // Solo session
    }
    
    // Track stationary periods
    let stationaryStart = null;
    let stationaryDuration = 0;
    
    for (let i = 30; i < inputs.length; i++) {
      const curr = inputs[i];
      const prev30 = inputs[i - 30]; // ~1 second ago at 30Hz
      
      // Skip if no orientation or position data
      if (!curr.orientation || !curr.position) {
        continue;
      }
      
      // Check if car is stationary (< 5 km/h)
      const isStationary = curr.speed_kmh < this.thresholds.disabledCarBehavior.stationaryThreshold;
      
      if (isStationary) {
        // Track stationary duration
        if (!stationaryStart) {
          stationaryStart = curr.timestamp;
        }
        stationaryDuration = curr.timestamp.getTime() - stationaryStart.getTime();
      } else {
        // Reset if moving
        stationaryStart = null;
        stationaryDuration = 0;
      }
      
      // Check for reverse gear usage while near traffic
      const inReverse = curr.gear === this.thresholds.disabledCarBehavior.reverseGear;
      
      if (inReverse) {
        // Find nearby traffic
        const timeWindow = 200;
        const windowStart = new Date(curr.timestamp.getTime() - timeWindow);
        const windowEnd = new Date(curr.timestamp.getTime() + timeWindow);
        
        const nearbyTraffic = await this.mongoDb.collection('incident_inputs').find({
          session_id: sessionId,
          driver_id: { $in: otherDriverIds },
          timestamp: { $gte: windowStart, $lte: windowEnd }
        }).toArray();
        
        let dangerousReverse = false;
        let impededDrivers = [];
        
        for (const traffic of nearbyTraffic) {
          if (!traffic.position) continue;
          
          // Calculate distance to traffic
          const dx = curr.position.x - traffic.position.x;
          const dy = curr.position.y - traffic.position.y;
          const dz = curr.position.z - traffic.position.z;
          const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
          
          if (distance > this.thresholds.disabledCarBehavior.proximityThreshold) {
            continue;
          }
          
          // Check if traffic is at racing speed
          const trafficAtSpeed = traffic.speed_kmh > this.thresholds.disabledCarBehavior.trafficSpeed;
          
          if (trafficAtSpeed) {
            const trafficDriver = allDrivers.find(d => d.driver_id === traffic.driver_id);
            
            impededDrivers.push({
              driver_id: traffic.driver_id,
              steam_id: trafficDriver?.steam_id || 'unknown',
              driver_name: trafficDriver?.driver_name || traffic.driver_id,
              distance_m: distance.toFixed(2),
              traffic_speed: traffic.speed_kmh.toFixed(1)
            });
            
            dangerousReverse = true;
          }
        }
        
        // Flag if reversing near racing traffic
        if (dangerousReverse) {
          let confidence = 75; // High base confidence - very dangerous
          
          if (impededDrivers.length > 1) confidence += 10; // Multiple cars endangered
          if (curr.throttle > 0.3) confidence += 10; // Active reverse throttle
          
          incidents.push({
            type: 'dangerous_reverse',
            severity: 'high',
            confidence,
            description: 'Reversing across track into live racing traffic',
            timestamp: curr.timestamp,
            lap: curr.lap,
            evidence: {
              gear: curr.gear,
              speed_kmh: curr.speed_kmh.toFixed(1),
              throttle: curr.throttle.toFixed(2),
              nearby_traffic_count: impededDrivers.length,
              impeded_drivers: impededDrivers,
              position: {
                x: curr.position.x.toFixed(2),
                z: curr.position.z.toFixed(2)
              }
            },
            recommendation: 'Report immediately - reversing into traffic (extremely dangerous)'
          });
          
          console.log(`[IncidentAnalyzer] 🚨 Dangerous reverse detected: ${driverId} reversed near ${impededDrivers.length} car(s) (confidence: ${confidence}%)`);
        }
      }
      
      // Check for stationary blocking (persistent yellow flags)
      if (stationaryDuration > this.thresholds.disabledCarBehavior.stationaryDuration) {
        // Check if near racing line (traffic approaching)
        const timeWindow = 500; // 500ms window
        const windowStart = new Date(curr.timestamp.getTime() - timeWindow);
        const windowEnd = new Date(curr.timestamp.getTime() + timeWindow);
        
        const nearbyTraffic = await this.mongoDb.collection('incident_inputs').find({
          session_id: sessionId,
          driver_id: { $in: otherDriverIds },
          timestamp: { $gte: windowStart, $lte: windowEnd }
        }).toArray();
        
        let blockingTraffic = false;
        let approachingCars = [];
        
        for (const traffic of nearbyTraffic) {
          if (!traffic.position) continue;
          
          const dx = curr.position.x - traffic.position.x;
          const dy = curr.position.y - traffic.position.y;
          const dz = curr.position.z - traffic.position.z;
          const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
          
          // If traffic within 30m and at racing speed, we're blocking
          if (distance < 30 && traffic.speed_kmh > this.thresholds.disabledCarBehavior.trafficSpeed) {
            const trafficDriver = allDrivers.find(d => d.driver_id === traffic.driver_id);
            
            approachingCars.push({
              driver_id: traffic.driver_id,
              driver_name: trafficDriver?.driver_name || traffic.driver_id,
              distance_m: distance.toFixed(2),
              speed_kmh: traffic.speed_kmh.toFixed(1)
            });
            
            blockingTraffic = true;
          }
        }
        
        // Flag if stationary and blocking traffic
        if (blockingTraffic && approachingCars.length > 0) {
          // Check for cross-track movement (trying to clear but doing it unsafely)
          const yawChange = Math.abs(curr.orientation.yaw - prev30.orientation.yaw);
          const crossingTrack = yawChange > this.thresholds.disabledCarBehavior.crossTrackYaw;
          
          let confidence = 65; // Medium-high base
          
          if (stationaryDuration > 20000) confidence += 10; // 20+ seconds stationary
          if (approachingCars.length > 2) confidence += 10; // Multiple cars affected
          if (crossingTrack) confidence += 10; // Unsafe clearing attempt
          
          const incidentType = crossingTrack ? 'unsafe_track_clearing' : 'stationary_blocking';
          const description = crossingTrack 
            ? 'Disabled car attempting unsafe cross-track movement near racing traffic'
            : 'Disabled car blocking racing line - persistent yellow flags';
          
          incidents.push({
            type: incidentType,
            severity: approachingCars.length > 2 ? 'high' : 'medium',
            confidence,
            description,
            timestamp: curr.timestamp,
            lap: curr.lap,
            evidence: {
              stationary_duration_seconds: (stationaryDuration / 1000).toFixed(1),
              speed_kmh: curr.speed_kmh.toFixed(1),
              gear: curr.gear,
              yaw_change: yawChange.toFixed(1),
              crossing_track: crossingTrack,
              approaching_cars_count: approachingCars.length,
              approaching_cars: approachingCars,
              position: {
                x: curr.position.x.toFixed(2),
                z: curr.position.z.toFixed(2)
              }
            },
            recommendation: crossingTrack
              ? 'Penalize - unsafe track clearing (should pit or wait for clear)'
              : 'Warning - remove from racing surface (use tow or pit)'
          });
          
          console.log(`[IncidentAnalyzer] 🚨 ${incidentType} detected: ${driverId} blocked ${approachingCars.length} car(s) for ${(stationaryDuration/1000).toFixed(1)}s (confidence: ${confidence}%)`);
          
          // Reset tracking to avoid duplicate flags
          stationaryStart = null;
          stationaryDuration = 0;
          
          // Jump ahead to avoid re-flagging same incident
          i += 300; // Skip ~10 seconds
        }
      }
    }
    
    return incidents;
  }
  
  /**
   * Detect general suspicious patterns
   */
  detectSuspiciousPatterns(inputs) {
    const patterns = [];
    
    // Check for formation lap behavior (lap 0 or very low lap distance)
    const formationLapInputs = inputs.filter(i => i.lap === 0 || i.lap_distance < 500);
    
    if (formationLapInputs.length > 0) {
      const hardBraking = formationLapInputs.filter(i => i.brake > 0.8);
      
      if (hardBraking.length > 3) {
        patterns.push({
          type: 'formation_lap_braking',
          description: 'Excessive hard braking during formation lap',
          count: hardBraking.length,
          severity: 'medium'
        });
      }
    }
    
    return patterns;
  }
  
  /**
   * Calculate overall malicious behavior score
   */
  calculateMaliceScore(incidents, patterns) {
    if (incidents.length === 0 && patterns.length === 0) {
      return 0;
    }
    
    // Weight by severity and confidence
    const severityWeights = {
      high: 1.0,
      medium: 0.6,
      low: 0.3
    };
    
    let totalScore = 0;
    let totalWeight = 0;
    
    for (const incident of incidents) {
      const weight = severityWeights[incident.severity] || 0.5;
      totalScore += incident.confidence * weight;
      totalWeight += weight;
    }
    
    // Add pattern penalties
    totalScore += patterns.length * 10;
    totalWeight += patterns.length * 0.1;
    
    return totalWeight > 0 ? Math.min(100, Math.round(totalScore / totalWeight)) : 0;
  }
  
  /**
   * Generate report recommendation
   * @param {Object} analysis - Analysis results
   * @returns {Object} Report recommendation
   */
  generateReportRecommendation(analysis) {
    const highConfidenceIncidents = analysis.reports
      .flatMap(r => r.incidents.filter(i => i.confidence > 75));
    
    if (highConfidenceIncidents.length === 0) {
      return {
        shouldReport: false,
        reason: 'No high-confidence malicious behavior detected',
        userPrompt: null
      };
    }
    
    // Group by driver
    const driverIncidents = new Map();
    
    for (const report of analysis.reports) {
      if (report.confidence > 70) {
        driverIncidents.set(report.driver_id, {
          steam_id: report.steam_id,
          incidents: report.incidents.filter(i => i.confidence > 75),
          confidence: report.confidence
        });
      }
    }
    
    const recommendations = [];
    
    for (const [driverId, data] of driverIncidents.entries()) {
      const incidentTypes = [...new Set(data.incidents.map(i => i.type))];
      
      recommendations.push({
        driver_id: driverId,
        steam_id: data.steam_id,
        confidence: data.confidence,
        incident_count: data.incidents.length,
        incident_types: incidentTypes,
        evidence: data.incidents.map(i => ({
          type: i.type,
          timestamp: i.timestamp,
          lap: i.lap,
          description: i.description,
          recommendation: i.recommendation
        })),
        suggested_action: data.confidence > 85 ? 'Report immediately' : 'Review and report'
      });
    }
    
    // Generate user-facing prompt
    const userPrompt = {
      message: `In your last race, ${recommendations.length} driver${recommendations.length > 1 ? 's' : ''} showed malicious intent. Would you like to review and report?`,
      options: [
        {
          label: 'Review All Incidents',
          action: 'review_all',
          description: `See detailed evidence for all ${recommendations.length} flagged driver(s)`
        },
        {
          label: 'Report All to Game Developers',
          action: 'report_all',
          description: 'Submit full evidence bundle to game developers for community clean-up',
          evidenceFiles: recommendations.map(r => `evidence_${r.steam_id}_${analysis.session_id}.json`)
        },
        {
          label: 'Select Drivers to Report',
          action: 'report_selective',
          description: 'Choose which drivers to report (personal grievances only)',
          drivers: recommendations.map(r => ({
            driver_id: r.driver_id,
            steam_id: r.steam_id,
            incident_count: r.incident_count,
            confidence: r.confidence
          }))
        },
        {
          label: 'Ignore',
          action: 'ignore',
          description: 'Focus on your own race, no reports submitted'
        }
      ],
      flaggedDrivers: recommendations
    };
    
    return {
      shouldReport: recommendations.length > 0,
      flagged_drivers: recommendations.length,
      recommendations,
      userPrompt
    };
  }
  
  /**
   * Generate evidence bundle for submission
   * @param {string} sessionId - Session ID
   * @param {string} steamId - Driver's Steam ID
   * @param {Array} incidents - Driver's incidents
   * @returns {Object} Evidence bundle ready for export
   */
  async generateEvidenceBundle(sessionId, steamId, incidents) {
    // Fetch session metadata
    const session = await this.db.collection('incident_sessions').findOne({ session_id: sessionId });
    
    // Fetch driver metadata
    const driver = await this.db.collection('incident_drivers').findOne({
      session_id: sessionId,
      steam_id: steamId
    });
    
    if (!session || !driver) {
      throw new Error(`Session or driver not found: ${sessionId}, ${steamId}`);
    }
    
    // Build evidence bundle
    const bundle = {
      report_metadata: {
        generated_at: new Date().toISOString(),
        ddre_version: '0.2.0',
        analysis_engine: 'DDRE AI Incident Analyzer v1.0',
        confidence_threshold: 75,
        report_type: 'malicious_behavior_evidence'
      },
      
      session: {
        session_id: sessionId,
        track: session.track_name,
        car_class: session.car_class,
        session_type: session.session_type,
        timestamp: session.timestamp,
        total_drivers: session.total_drivers
      },
      
      accused_driver: {
        steam_id: steamId,
        driver_name: driver.driver_name,
        car_class: driver.car_class,
        car_model: driver.car_model,
        car_number: driver.car_number,
        team_name: driver.team_name,
        is_player: driver.is_player
      },
      
      violations: incidents.map(incident => ({
        type: incident.type,
        severity: incident.severity,
        confidence: incident.confidence,
        lap: incident.lap,
        timestamp: incident.timestamp,
        description: incident.description,
        recommendation: incident.recommendation,
        evidence: incident.evidence || {},
        
        // FIA/Sim Racing rule context
        racing_rule_violated: this.getRuleViolation(incident.type),
        
        // Raw telemetry sample (proof)
        telemetry_snapshot: {
          throttle: incident.evidence?.throttle || 'N/A',
          brake: incident.evidence?.brake || 'N/A',
          steering: incident.evidence?.steering || 'N/A',
          gear: incident.evidence?.gear || 'N/A',
          speed_kmh: incident.evidence?.speed_kmh || 'N/A',
          yaw_angle: incident.evidence?.yaw_angle || 'N/A'
        }
      })),
      
      summary: {
        total_violations: incidents.length,
        highest_confidence: Math.max(...incidents.map(i => i.confidence)),
        violation_types: [...new Set(incidents.map(i => i.type))],
        recommended_action: Math.max(...incidents.map(i => i.confidence)) > 85
          ? 'Immediate report to game developers - severe violations detected'
          : 'Report to game developers or league administrators for review'
      },
      
      submission_guidance: {
        game_developer: 'Submit to official support channel with this evidence bundle',
        league_administrator: 'Forward to stewards for review and possible penalty',
        community_report: 'Share with racing community to warn others of malicious player'
      }
    };
    
    return bundle;
  }
  
  /**
   * Get FIA/Sim racing rule violated
   * @param {string} incidentType - Incident type
   * @returns {string} Rule description
   */
  getRuleViolation(incidentType) {
    const rules = {
      'brake_check': 'FIA ISC Appendix L - Dangerous driving: Brake-checking on straights or under formation laps',
      'dive_bomb': 'FIA Overtaking Rules - Must be substantially alongside before corner entry',
      'blocking': 'FIA ISC 20.4 - One defensive move allowed, weaving prohibited',
      'intentional_collision': 'FIA ISC Appendix L - Causing avoidable collision',
      'pit_maneuver': 'FIA ISC Appendix L - Dangerous driving: Steering into rival intentionally',
      'unsafe_rejoin': 'FIA ISC 13.4 - Rejoining track safely is driver\'s responsibility',
      'dangerous_reverse': 'FIA ISC 13.7 - Reversing on track prohibited',
      'stationary_blocking': 'FIA ISC 13.6 - Disabled cars must clear racing surface',
      'unsafe_track_clearing': 'FIA ISC 13.6 - Must wait for clear before crossing track'
    };
    
    return rules[incidentType] || 'General unsporting behavior';
  }
}

module.exports = IncidentAnalyzer;
