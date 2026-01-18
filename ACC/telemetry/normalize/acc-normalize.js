import { accCarSpecsById, rpmToPercent, steerToPercent } from './acc-car-specs.js';

function clampPct(v) {
  if (v === undefined || v === null || Number.isNaN(v)) return v;
  return Math.max(0, Math.min(100, v));
}

function toDeg(rad) {
  if (rad === undefined || rad === null || Number.isNaN(rad)) return undefined;
  return rad * (180 / Math.PI);
}

// Raw frame shape expected:
// {
//   game: 'acc',
//   ts: number,
//   physics: { packetId, sample: { speedKmh, gear, rpm, throttle, brake, steering, fuel, velocity:{x,y,z}, accG:{x,y,z}, wheelSlip:{fl,fr,rl,rr} } },
//   graphics?: { ... },
//   statics?: { ... }
// }
export function mapFrame(raw) {
  if (!raw?.physics?.sample) return null;

  const p = raw.physics.sample;
  const g = raw.graphics;
  const s = raw.statics;

  const carId = s?.playerCarID ?? s?.carModel ?? undefined;
  const carSpec = carId !== undefined ? accCarSpecsById[carId] : undefined;

  const steerDeg = p.steering ?? 0;
  const rpm = p.rpm ?? 0;
  const maxRpm = carSpec?.maxRpm;
  const maxSteerDeg = carSpec?.maxSteeringAngleDeg;

  const normalized = {
    timestampMs: raw.ts ?? Date.now(),
    sessionId: g?.sessionIndex !== undefined && s?.playerNick ? `acc-${g.sessionIndex}-${s.playerNick}` : 'acc-session',
    driverId: s?.playerNick ?? 'player',
    carModel: carSpec?.name ?? s?.carModel ?? 'unknown',
    trackId: s?.track ?? 'unknown',

    speedKph: p.speedKmh ?? 0,
    throttlePct: (p.throttle ?? p.gas ?? 0) * 100,
    brakePct: (p.brake ?? 0) * 100,
    clutchPct: p.clutch !== undefined ? (p.clutch * 100) : undefined,
    steerDeg,
    steerPct: steerToPercent(steerDeg, maxSteerDeg),
    gear: p.gear ?? 0,
    rpm,
    rpmPct: rpmToPercent(rpm, maxRpm),

    inputs: {
      speedKph: p.speedKmh ?? 0,
      throttlePct: (p.throttle ?? p.gas ?? 0) * 100,
      brakePct: (p.brake ?? 0) * 100,
      clutchPct: p.clutch !== undefined ? (p.clutch * 100) : undefined,
      steerDeg,
      steerPct: steerToPercent(steerDeg, maxSteerDeg),
      gear: p.gear ?? 0,
      rpm,
      rpmPct: rpmToPercent(rpm, maxRpm),
    },

    motion: {
      yawRateDegPerSec: p.localAngularVel?.[1] ? toDeg(p.localAngularVel[1]) : undefined,
      lateralG: p.accG?.x ?? p.accG?.[0],
      longitudinalG: p.accG?.z ?? p.accG?.[2],
      g: {
        lat: p.accG?.x ?? p.accG?.[0] ?? 0,
        long: p.accG?.z ?? p.accG?.[2] ?? 0,
        vert: p.accG?.y ?? p.accG?.[1] ?? 0,
      },
      tireTempFL: p.tyreCoreTemperature?.[0],
      tireTempFR: p.tyreCoreTemperature?.[1],
      tireTempRL: p.tyreCoreTemperature?.[2],
      tireTempRR: p.tyreCoreTemperature?.[3],
      tirePressureFL: p.wheelsPressure?.[0],
      tirePressureFR: p.wheelsPressure?.[1],
      tirePressureRL: p.wheelsPressure?.[2],
      tirePressureRR: p.wheelsPressure?.[3],
    },

    lapNumber: g?.completedLaps ?? 0,
    lapTimeMs: g?.iCurrentTime,
    sectorIndex: g?.currentSectorIndex,
    lapDistance: {
      lapNumber: g?.completedLaps ?? 0,
      lapTimeMs: g?.iCurrentTime,
      sectorIndex: g?.currentSectorIndex,
      isOutLap: g?.isInPitLane === 1 || g?.isInPit === 1,
      isInLap: g?.isInPitLane === 1,
    },

    position: {
      normalizedPosition: g?.normalizedCarPosition,
      x: g?.carCoordinates?.[g?.playerCarID * 3] ?? undefined,
      y: g?.carCoordinates?.[g?.playerCarID * 3 + 1] ?? undefined,
      z: g?.carCoordinates?.[g?.playerCarID * 3 + 2] ?? undefined,
    },

    offTrack: (p.numberOfTyresOut ?? 0) > 2,
    contact: false,
    pitLimiter: p.pitLimiterOn === 1,
    drsActive: p.drsEnabled === 1,
  };

  return fixups(normalized);
}

export function mapEvents(raw, prevLapNumberRef = { value: 0 }) {
  const events = [];
  const g = raw?.graphics;
  if (!g) return events;

  // Lap completed
  if (g.completedLaps > prevLapNumberRef.value && prevLapNumberRef.value > 0) {
    events.push({
      type: 'LapCompleted',
      sessionId: `acc-${g.sessionIndex}`,
      lapNumber: prevLapNumberRef.value,
      lapTimeMs: g.iLastTime,
      timestampMs: Date.now(),
    });
  }
  prevLapNumberRef.value = g.completedLaps;

  // Sector completed
  if (g.lastSectorTime > 0) {
    events.push({
      type: 'SectorCompleted',
      sessionId: `acc-${g.sessionIndex}`,
      sectorIndex: g.currentSectorIndex - 1,
      sectorTimeMs: g.lastSectorTime,
      timestampMs: Date.now(),
    });
  }

  // Pit event (simple enter signal)
  if (g.isInPit === 1 || g.isInPitLane === 1) {
    events.push({
      type: 'PitEvent',
      sessionId: `acc-${g.sessionIndex}`,
      action: 'enter',
      timestampMs: Date.now(),
    });
  }

  return events;
}

export function fixups(frame) {
  return {
    ...frame,
    lapNumber: Math.max(1, frame.lapNumber ?? 1),
    throttlePct: clampPct(frame.throttlePct),
    brakePct: clampPct(frame.brakePct),
    clutchPct: frame.clutchPct !== undefined ? clampPct(frame.clutchPct) : undefined,
  };
}
