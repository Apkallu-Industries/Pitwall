/**
 * lap-normalizer - Build a compact, LLM-friendly summary of a raw lap
 *
 * Goal: preserve key telemetry (speed/gear/throttle/brake/lapDistPct)
 * while keeping payload size bounded.
 */

function getNumber(val) {
  return (typeof val === 'number' && !Number.isNaN(val)) ? val : null;
}

function getLapDistPct(frame) {
  if (!frame) return null;
  return getNumber(frame.position?.lapDistPct)
    ?? getNumber(frame.lapDistPct)
    ?? getNumber(frame.sample?.lapDistPct);
}

function getSpeed(frame) {
  return getNumber(frame.carState?.speedKph)
    ?? getNumber(frame.speed)
    ?? getNumber(frame.sample?.speedKmh)
    ?? getNumber(frame.sample?.speedKph);
}

function getRpm(frame) {
  return getNumber(frame.carState?.rpm)
    ?? getNumber(frame.rpm)
    ?? getNumber(frame.sample?.rpm);
}

function getGear(frame) {
  return getNumber(frame.carState?.gear)
    ?? getNumber(frame.gear)
    ?? getNumber(frame.sample?.gear);
}

function getThrottle(frame) {
  return getNumber(frame.carState?.throttle)
    ?? getNumber(frame.throttle)
    ?? getNumber(frame.signals?.throttle?.pedal)
    ?? getNumber(frame.sample?.throttle);
}

function getBrake(frame) {
  return getNumber(frame.carState?.brake)
    ?? getNumber(frame.brake)
    ?? getNumber(frame.signals?.brake?.pedal)
    ?? getNumber(frame.sample?.brake);
}

function getSteering(frame) {
  return getNumber(frame.carState?.steeringAngle)
    ?? getNumber(frame.steering)
    ?? getNumber(frame.sample?.steering);
}

function getPosition(frame) {
  const pos = frame.position?.posWS
    ?? frame.position?.worldPos
    ?? frame.chassis?.posWS
    ?? frame.chassis?.position
    ?? frame.position?.pos
    ?? null;

  if (Array.isArray(pos)) return { x: pos[0], y: pos[1], z: pos[2] };
  if (pos && typeof pos === 'object' && ['x','y','z'].every(k => k in pos)) return pos;
  return null;
}

function normalizeLapForLM(lapSummary, frames = [], options = {}) {
  const safeFrames = Array.isArray(frames) ? frames : [];
  const maxSamples = options.maxSamples || 300;
  const total = safeFrames.length;
  const step = total > maxSamples ? Math.ceil(total / maxSamples) : 1;

  let speedSum = 0, speedMin = Infinity, speedMax = -Infinity, speedCount = 0;
  let throttleSum = 0, throttleCount = 0;
  let brakeSum = 0, brakeCount = 0;
  let rpmSum = 0, rpmCount = 0;
  const gearCounts = {};

  const samples = [];
  let firstTs = null;
  let lastTs = null;

  safeFrames.forEach((frame, idx) => {
    const speed = getSpeed(frame);
    const throttle = getThrottle(frame);
    const brake = getBrake(frame);
    const rpm = getRpm(frame);
    const gear = getGear(frame);
    const lapDistPct = getLapDistPct(frame);
    const steering = getSteering(frame);
    const pos = getPosition(frame);

    const ts = getNumber(frame.timestampSim) ?? getNumber(frame.timestampHost) ?? null;
    if (ts !== null) {
      if (firstTs === null) firstTs = ts;
      lastTs = ts;
    }

    if (speed !== null) {
      speedSum += speed; speedCount += 1;
      speedMin = Math.min(speedMin, speed);
      speedMax = Math.max(speedMax, speed);
    }
    if (throttle !== null) { throttleSum += throttle; throttleCount += 1; }
    if (brake !== null) { brakeSum += brake; brakeCount += 1; }
    if (rpm !== null) { rpmSum += rpm; rpmCount += 1; }
    if (gear !== null) { gearCounts[gear] = (gearCounts[gear] || 0) + 1; }

    if (idx % step === 0) {
      const sample = {
        t: ts,
        lapDistPct,
        speedKph: speed,
        gear,
        throttle,
        brake,
        steering,
      };
      // Only include position if not stripped (saves massive token count)
      if (!options.stripPosition) {
        sample.rpm = rpm;
        sample.pos = pos;
      }
      samples.push(sample);
    }
  });

  const durationMs = (firstTs !== null && lastTs !== null)
    ? Math.max(0, (lastTs - firstTs) * (firstTs < 1000 ? 1000 : 1))
    : null;

  return {
    meta: {
      sessionId: lapSummary?.sessionId || null,
      lapNumber: lapSummary?.lapNumber || null,
      source: lapSummary?.source || null,
      trackName: lapSummary?.trackName || null,
      carName: lapSummary?.carName || null,
      units: {
        speed: 'kph',
        throttle: '0-1 or % (raw)',
        brake: '0-1 or % (raw)',
        lapDistPct: '0..1'
      }
    },
    stats: {
      frames: total,
      durationMs,
      speed: {
        avg: speedCount ? speedSum / speedCount : null,
        min: speedCount ? speedMin : null,
        max: speedCount ? speedMax : null
      },
      throttleAvg: throttleCount ? throttleSum / throttleCount : null,
      brakeAvg: brakeCount ? brakeSum / brakeCount : null,
      rpmAvg: rpmCount ? rpmSum / rpmCount : null,
      gearCounts
    },
    corners: Array.isArray(lapSummary?.corners) ? lapSummary.corners : [],
    samples
  };
}

module.exports = {
  normalizeLapForLM
};
