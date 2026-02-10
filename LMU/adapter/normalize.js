// adapters/lmu/normalize.js
// Produces a normalized LMU packet for UI consumption.
// This is JS for runtime compatibility; see types/telemetry.lmu.ts for the interface.

function ms(v) {
  if (v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
function normalizeSteer(v) {
  if (v === null || v === undefined) return null;
  // Convert radians to degrees if looks like radians
  if (Math.abs(v) < Math.PI) return +(Number(v) * 180 / Math.PI).toFixed(2);
  return +Number(v).toFixed(2);
}
function coalesceBool(v) {
  if (v === null || v === undefined) return null;
  return !!v;
}

function normalizeLmu(standings, telemetry, session, weather, opts) {
  const now = Date.now();
  const leaderboard = Array.isArray(standings?.cars) ? standings.cars.map((c) => ({
    pos: Number(c.position ?? c.pos ?? 0),
    carNumber: String(c.carNumber ?? c.number ?? ''),
    class: c.class ?? c.className,
    driver: {
      name: c.driver?.name ?? c.driverName,
      shortName: c.driver?.shortName ?? c.shortName,
      team: c.driver?.team ?? c.team,
      id: c.driver?.id ?? c.driverId
    },
    car: { id: c.carId ?? c.modelId, name: c.carModel ?? c.modelName },
    lapsCompleted: Number(c.lapsCompleted ?? c.laps ?? 0) || 0,
    bestLap: {
      lap: Number(c.bestLap?.lap ?? c.bestLapLap),
      timeMs: ms(c.bestLap?.timeMs ?? c.bestLapMs),
      sectorsMs: Array.isArray(c.bestLap?.sectorsMs) ? c.bestLap.sectorsMs : undefined
    },
    lastLap: {
      lap: Number(c.lastLap?.lap ?? c.lastLapLap),
      timeMs: ms(c.lastLap?.timeMs ?? c.lastLapMs)
    },
    gapToLeadMs: ms(c.gapToLeaderMs ?? c.gapMs ?? c.gapToLeadMs),
    intervalAheadMs: ms(c.intervalAheadMs ?? c.intervalMs),
    pitStops: Number(c.pitStops ?? c.pits ?? 0),
    status: c.state ?? c.status,
    pit: { inPit: !!(c.inPit ?? c.pit?.in), pitWindow: c.pitWindow },
    deltaLiveMs: ms(c.deltaLiveMs)
  })) : [];

  const playerNumber = opts?.playerCarNumber ?? (leaderboard[0]?.carNumber ?? null);
  const telCars = Array.isArray(telemetry?.cars) ? telemetry.cars : [];
  const t = telCars.find((x) => String(x.carNumber ?? x.number) === String(playerNumber)) || {};

  const playerLb = leaderboard.find((l) => String(l.carNumber) === String(playerNumber));

  const packet = {
    sim: 'lmu',
    ts: now,
    session: {
      type: session?.type ?? 'race',
      phase: session?.phase ?? 'green',
      timeRemainingSec: (session?.timeRemainingSec != null) ? Number(session.timeRemainingSec) : null,
      serverName: session?.serverName,
      track: {
        id: session?.track?.id,
        name: session?.track?.name ?? session?.trackName,
        lengthKm: (session?.track?.lengthKm != null) ? Number(session.track.lengthKm) : null,
        layout: session?.track?.layout
      },
      weather: {
        ambientC: weather?.ambientC ?? null,
        trackC: weather?.trackC ?? null,
        rainLevel: weather?.rainLevel ?? null,
        windKph: weather?.windKph ?? null,
        windDirDeg: weather?.windDirDeg ?? null
      }
    },
    leaderboard,
    player: {
      carNumber: playerNumber != null ? String(playerNumber) : undefined,
      class: playerLb?.class,
      lap: Number(t.lap ?? t.currentLap ?? playerLb?.lapsCompleted) || undefined,
      lapDistPct: (t.lapDistPct != null) ? Number(t.lapDistPct) : (t.normalizedCarPosition != null ? Number(t.normalizedCarPosition) : null),
      pos: playerLb?.pos,
      telemetry: {
        speedKph: (t.speedKph != null) ? Number(t.speedKph) : (t.speedMps != null ? Number(t.speedMps) * 3.6 : undefined),
        rpm: (t.rpm != null) ? Number(t.rpm) : undefined,
        gear: (t.gear != null) ? Number(t.gear) : undefined,
        throttle: (t.throttle != null) ? Number(t.throttle) : undefined,
        brake: (t.brake != null) ? Number(t.brake) : undefined,
        clutch: (t.clutch != null) ? Number(t.clutch) : undefined,
        steerDeg: normalizeSteer(t.steerDeg ?? t.steer ?? null),
        drs: coalesceBool(t.drs),
        ersDeploy: (t.ersDeploy != null) ? Number(t.ersDeploy) : null
      },
      tyres: t.tyres || undefined,
      fuel: t.fuel || undefined,
      ers: t.ers ? { socPct: (t.ers.socPct != null) ? Number(t.ers.socPct) : null } : undefined,
      flags: t.flags ? { yellow: !!t.flags.yellow, blue: !!t.flags.blue, black: !!t.flags.black } : undefined
    },
    events: Array.isArray(telemetry?.events) ? telemetry.events.map((e) => ({
      ts: Number(e.ts ?? now),
      type: e.type,
      carNumber: e.carNumber != null ? String(e.carNumber) : undefined,
      sector: (e.sector != null) ? Number(e.sector) : undefined,
      timeMs: ms(e.timeMs),
      flag: e.flag
    })) : undefined,
    health: {
      source: 'lmutools',
      freshnessMs: (telemetry?.freshnessMs != null) ? Number(telemetry.freshnessMs) : undefined,
      http639x: opts?.httpOrigin
    }
  };

  return packet;
}

module.exports = { normalizeLmu };
