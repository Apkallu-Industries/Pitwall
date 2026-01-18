/**
 * LMU (Le Mans Ultimate) Game Adapter
 * 
 * Maps LMU shared memory and UDP telemetry to normalized format.
 * This is the reference implementation that proves the multi-sim architecture.
 * 
 * LMU provides rich telemetry via:
 * - REST API (session state, lap times, standings)
 * - UDP packets (player inputs: throttle, brake, steering)
 * - Shared memory (full vehicle dynamics)
 */

import type { GameAdapter, AdapterOptions } from '../telemetry/adapter';
import type { NormalizedTelemetry, TelemetryEvent, AdapterStatus } from '../telemetry/contracts';

/**
 * LMU Game Adapter
 * 
 * Converts LMU telemetry → NormalizedTelemetry format.
 * Integrates with existing LMU infrastructure (REST + UDP + SharedMem).
 */
export class LMUAdapter implements GameAdapter {
  id = 'lmu';
  displayName = 'Le Mans Ultimate';
  supportsSharedMemory = true;

  private connected = false;
  private lastFrameMs = 0;
  private errors: string[] = [];

  async init(options?: AdapterOptions): Promise<void> {
    console.log('[LMUAdapter] Initializing LMU adapter...', options);
    
    // TODO: Connect to LMU shared memory / UDP bridge
    // For now, assume existing telemetry-server.js infrastructure
    
    this.connected = true;
    this.errors = [];
    console.log('[LMUAdapter] LMU adapter initialized');
  }

  async dispose(): Promise<void> {
    console.log('[LMUAdapter] Disposing LMU adapter...');
    
    // TODO: Disconnect from LMU shared memory / UDP
    
    this.connected = false;
    console.log('[LMUAdapter] LMU adapter disposed');
  }

  /**
   * Map LMU telemetry frame → NormalizedTelemetry
   * 
   * LMU raw format (from existing telemetry-server.js):
   * {
   *   sessionId, driverId, car, track,
   *   speed, throttle, brake, steerDeg, gear, rpm,
   *   yawRate, slipF, slipR, latG, longG,
   *   tire: { FL: { temp, pressure }, FR, RL, RR },
   *   lap, lapTimeMs, offTrack, contact, pitLimiter
   * }
   */
  mapFrame(raw: unknown): NormalizedTelemetry | null {
    const r = raw as any;

    // Validate basic structure
    if (!r || typeof r !== 'object') {
      return null;
    }

    // Map to normalized format
    try {
      return {
        // Core
        timestampMs: r.ts ?? r.timestamp ?? Date.now(),
        sessionId: r.sessionId ?? 'unknown',
        driverId: r.driverId ?? r.playerId ?? 'player',
        carModel: r.car ?? r.carModel ?? 'unknown',
        trackId: r.track ?? r.trackName ?? 'unknown',

        // Flat inputs (required)
        speedKph: r.speed ?? 0,
        throttlePct: (r.throttle ?? 0) * 100,
        brakePct: (r.brake ?? 0) * 100,
        clutchPct: (r.clutch ?? 0) * 100,
        steerDeg: r.steerDeg ?? r.steeringAngle ?? 0,
        gear: r.gear ?? 0,
        rpm: r.rpm ?? r.engineRpm ?? 0,

        // Grouped inputs for consumers that expect nested structure
        inputs: {
          speedKph: r.speed ?? 0,
          throttlePct: (r.throttle ?? 0) * 100,
          brakePct: (r.brake ?? 0) * 100,
          clutchPct: (r.clutch ?? 0) * 100,
          steerDeg: r.steerDeg ?? r.steeringAngle ?? 0,
          gear: r.gear ?? 0,
          rpm: r.rpm ?? r.engineRpm ?? 0
        },

        // Dynamics (normalized motion block)
        motion: {
          yawRateDegPerSec: r.yawRate ?? r.yawRateDeg,
          lateralG: r.latG ?? r.lateralAcceleration,
          longitudinalG: r.longG ?? r.longitudinalAcceleration,

          tireTempFL: r.tire?.FL?.temp ?? r.tireTemp?.FL,
          tireTempFR: r.tire?.FR?.temp ?? r.tireTemp?.FR,
          tireTempRL: r.tire?.RL?.temp ?? r.tireTemp?.RL,
          tireTempRR: r.tire?.RR?.temp ?? r.tireTemp?.RR,

          tirePressureFL: r.tire?.FL?.pressure ?? r.tirePressure?.FL,
          tirePressureFR: r.tire?.FR?.pressure ?? r.tirePressure?.FR,
          tirePressureRL: r.tire?.RL?.pressure ?? r.tirePressure?.RL,
          tirePressureRR: r.tire?.RR?.pressure ?? r.tirePressure?.RR
        },

  // Lap/session
        lapNumber: r.lap ?? r.lapNumber ?? 0,
        lapTimeMs: r.lapTimeMs ?? r.currentLapTime,
        sectorIndex: r.sectorIndex ?? r.sector,
        lapDistance: {
          lapNumber: r.lap ?? r.lapNumber ?? 0,
          lapTimeMs: r.lapTimeMs ?? r.currentLapTime,
          sectorIndex: r.sectorIndex ?? r.sector,
          isOutLap: r.isOutLap ?? false,
          isInLap: r.isInLap ?? false
        },

        // Position/track (LMU UDP may not provide full world position, so use lap distance as proxy)
        position: {
          normalizedPosition: r.normalizedPosition ?? 0
        },

        // Flags/incidents
        offTrack: r.offTrack ?? false,
        contact: r.contact ?? r.hasContact ?? false,
        pitLimiter: r.pitLimiter ?? r.pitLimiterOn ?? false,
        drsActive: r.drsActive ?? r.drs ?? false
      };
    } catch (error) {
      console.error('[LMUAdapter] Error mapping frame:', error);
      this.errors.push(`Frame mapping error: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    }
  }

  /**
   * Map LMU events → TelemetryEvents
   * 
   * LMU events (from lap-capture.js):
   * - lapCompleted: { sessionId, lap, lapTimeMs, ts }
   * - offTrack: { sessionId, lap, ts }
   * - contact: { sessionId, lap, ts }
   */
  mapEvents(raw: unknown): TelemetryEvent[] {
    const r = raw as any;
    const events: TelemetryEvent[] = [];

    try {
      // Lap completed
      if (r.lapCompleted || r.type === 'lapCompleted') {
        events.push({
          type: 'LapCompleted',
          sessionId: r.sessionId ?? 'unknown',
          lapNumber: r.lap ?? r.lapNumber ?? 0,
          lapTimeMs: r.lapTimeMs ?? r.lapTime ?? 0,
          timestampMs: r.ts ?? r.timestamp ?? Date.now()
        });
      }

      // Lap started
      if (r.lapStarted || r.type === 'lapStarted') {
        events.push({
          type: 'LapStarted',
          sessionId: r.sessionId ?? 'unknown',
          lapNumber: r.lap ?? r.lapNumber ?? 0,
          timestampMs: r.ts ?? r.timestamp ?? Date.now()
        });
      }

      // Sector completed
      if (r.sectorCompleted || r.type === 'sectorCompleted') {
        events.push({
          type: 'SectorCompleted',
          sessionId: r.sessionId ?? 'unknown',
          sectorIndex: r.sectorIndex ?? r.sector ?? 0,
          sectorTimeMs: r.sectorTimeMs ?? r.sectorTime ?? 0,
          timestampMs: r.ts ?? r.timestamp ?? Date.now()
        });
      }

      // Off-track incident
      if (r.offTrack || r.type === 'offTrack') {
        events.push({
          type: 'Incident',
          sessionId: r.sessionId ?? 'unknown',
          lapNumber: r.lap ?? r.lapNumber ?? 0,
          kind: 'offTrack',
          timestampMs: r.ts ?? r.timestamp ?? Date.now()
        });
      }

      // Contact incident
      if (r.contact || r.type === 'contact') {
        events.push({
          type: 'Incident',
          sessionId: r.sessionId ?? 'unknown',
          lapNumber: r.lap ?? r.lapNumber ?? 0,
          kind: 'contact',
          timestampMs: r.ts ?? r.timestamp ?? Date.now()
        });
      }

      // Pit events
      if (r.pitEnter || r.type === 'pitEnter') {
        events.push({
          type: 'PitEvent',
          sessionId: r.sessionId ?? 'unknown',
          action: 'enter',
          timestampMs: r.ts ?? r.timestamp ?? Date.now()
        });
      }

      if (r.pitExit || r.type === 'pitExit') {
        events.push({
          type: 'PitEvent',
          sessionId: r.sessionId ?? 'unknown',
          action: 'exit',
          timestampMs: r.ts ?? r.timestamp ?? Date.now()
        });
      }
    } catch (error) {
      console.error('[LMUAdapter] Error mapping events:', error);
      this.errors.push(`Event mapping error: ${error instanceof Error ? error.message : String(error)}`);
    }

    return events;
  }

  /**
   * LMU-specific fixups
   * 
   * - Normalize lap numbers (LMU uses 0-based, we want 1-based)
   * - Clamp percentages to 0-100 range
   * - Handle missing session IDs
   */
  fixups(frame: NormalizedTelemetry): NormalizedTelemetry {
    return {
      ...frame,
      // Ensure lap numbers are 1-based
      lapNumber: Math.max(1, frame.lapNumber),
      
      // Clamp percentages to valid range
      throttlePct: Math.max(0, Math.min(100, frame.throttlePct)),
      brakePct: Math.max(0, Math.min(100, frame.brakePct)),
      clutchPct: frame.clutchPct ? Math.max(0, Math.min(100, frame.clutchPct)) : undefined
    };
  }

  getStatus(): AdapterStatus {
    return {
      adapterId: this.id,
      connected: this.connected,
      lastFrameMs: this.lastFrameMs,
      errors: [...this.errors],
      metadata: {
        displayName: this.displayName,
        sharedMemory: this.supportsSharedMemory
      }
    };
  }
}

/**
 * Export singleton instance for easy registration
 */
export const lmuAdapter = new LMUAdapter();
