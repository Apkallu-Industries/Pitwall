const monzaMap = require('./corner-maps/monza.cjs');
const monzaCombinedMap = require('./corner-maps/monza_combined.cjs');

function getLapDistPct(frame) {
  if (!frame) return null;
  if (frame.position && typeof frame.position.lapDistPct === 'number') return frame.position.lapDistPct;
  if (typeof frame.lapDistPct === 'number') return frame.lapDistPct;
  if (typeof frame.sample?.lapDistPct === 'number') return frame.sample.lapDistPct;
  return null;
}

function isCleanFrame(frame) {
  const lapDistPct = getLapDistPct(frame);
  if (typeof lapDistPct !== 'number') return false;

  const flags = frame?.flags || {};
  const onTrack = flags.onTrack !== undefined ? flags.onTrack : true;
  const isReplay = flags.isReplay === true;
  const isInPit = flags.isInPit === true;

  return onTrack && !isReplay && !isInPit;
}

function frameInWindow(pct, startPct, endPct, wrap = false) {
  if (typeof pct !== 'number' || typeof startPct !== 'number' || typeof endPct !== 'number') return false;
  if (wrap && startPct > endPct) {
    return pct >= startPct || pct <= endPct;
  }
  return pct >= startPct && pct <= endPct;
}

/**
 * Select the appropriate corner map based on track identification.
 * Uses 3-layer bulletproof detection:
 *   1. trackConfigId (from SessionEngine's _resolveTrackConfigId)
 *   2. trackConfig (iRacing WeekendInfo.TrackConfigName)
 *   3. trackName heuristics (fallback)
 */
function selectCornerMap(trackName = '', trackConfig = '', trackConfigId = '') {
  // ═══ LAYER 1: Config-aware ID (Bulletproof) ═══
  if (trackConfigId) {
    const id = trackConfigId.toLowerCase();
    if (id === 'monza_combined') return monzaCombinedMap;
    if (id === 'monza_gp' || id === 'monza_grand_prix') return monzaMap;
    if (id.startsWith('monza_')) return null; // Other Monza configs — no map yet
  }

  // ═══ LAYER 2: TrackConfigName (Reliable) ═══
  if (trackConfig) {
    const config = trackConfig.toLowerCase();
    const name = (trackName || '').toLowerCase();
    if (name.includes('monza')) {
      if (config.includes('combined')) return monzaCombinedMap;
      return monzaMap; // Any non-combined Monza config = GP map
    }
  }

  // ═══ LAYER 3: Name heuristics (Fallback) ═══
  const name = (trackName || '').toLowerCase();
  
  // Specific check for Monza Combined
  if (name.includes('monza') && name.includes('combined')) {
    return monzaCombinedMap;
  }

  // Default Monza GP
  if (name.includes('monza')) return monzaMap;
  return null;
}

function buildOrderedCorners(trackName = '', corners = [], mapOverride = null) {
  const map = mapOverride || selectCornerMap(trackName);
  if (!map) return null;

  const lookup = new Map();
  (corners || []).forEach((c) => {
    if (!c || !c.id) return;
    lookup.set(c.id.toLowerCase(), c);
  });

  return map.map((def) => {
    const defId = def.id ?? def.cornerId ?? def.name;
    const key = defId ? defId.toLowerCase() : '';
    const match = defId ? lookup.get(key) || null : null;

    return {
      id: defId,
      name: def.name,
      type: def.type || match?.type || 'unknown',
      metrics: match
    };
  });
}

function computeCornerMetrics(frames = [], trackName = '', bests = {}, trackConfig = '', trackConfigId = '') {
  const map = selectCornerMap(trackName, trackConfig, trackConfigId);
  if (!map || !Array.isArray(frames) || frames.length === 0) {
    console.log(`[CornerAnalyzer] ❌ Cannot compute: map=${!!map} frames=${frames?.length || 0} trackName="${trackName}" configId="${trackConfigId}"`);
    return { corners: [], bests };
  }

  const cleanFrames = frames.filter(isCleanFrame);
  if (cleanFrames.length === 0) {
    console.log(`[CornerAnalyzer] ❌ No clean frames from ${frames.length} total frames`);
    // Debug: sample some frames to understand why they're filtered out
    if (frames.length > 0) {
      const sample = frames.slice(0, 3);
      sample.forEach((f, i) => {
        const pct = getLapDistPct(f);
        const flags = f?.flags || {};
        console.log(`[CornerAnalyzer] Frame ${i}: lapDistPct=${pct} onTrack=${flags.onTrack} isReplay=${flags.isReplay} isInPit=${flags.isInPit}`);
      });
    }
    return { corners: [], bests };
  }

  // Diagnostic: Show frame coverage for the lap
  const pctValues = cleanFrames.map(f => getLapDistPct(f)).filter(p => p !== null);
  const minPct = Math.min(...pctValues);
  const maxPct = Math.max(...pctValues);
  console.log(`[CornerAnalyzer] ✅ Frame coverage: ${pctValues.length} clean frames (of ${frames.length}), lapDistPct range: ${minPct.toFixed(3)} - ${maxPct.toFixed(3)}`);

  const corners = [];

  map.forEach(corner => {
    const cornerId = corner.id ?? corner.cornerId ?? corner.name;
    if (cornerId === undefined || typeof corner.startPct !== 'number' || typeof corner.endPct !== 'number') return;

    const seg = cleanFrames.filter(f => {
      const lapDistPct = getLapDistPct(f);
      return frameInWindow(lapDistPct, corner.startPct, corner.endPct, corner.wrap);
    });
    
    // Log frame count per corner for diagnostics
    if (seg.length < 3) {
      console.log(`[CornerAnalyzer] ${cornerId} (${corner.startPct.toFixed(2)}-${corner.endPct.toFixed(2)}): SKIPPED (only ${seg.length} frames)`);
      return; // not enough data
    }

    // derive dt from timestampSim; fallback to 0.016s
    let cornerTime = 0;
    let minSpeed = Number.POSITIVE_INFINITY;
    let entrySum = 0, entryCount = 0;
    let exitSum = 0, exitCount = 0;
    let brakingStartPct = null;
    let throttleOnPct = null;

    const entryCut = Math.max(1, Math.floor(seg.length * 0.2));
    const exitCut = Math.max(1, Math.floor(seg.length * 0.2));

    seg.forEach((f, idx) => {
      const prev = idx > 0 ? seg[idx - 1] : null;
      const dt = prev && typeof f.timestampSim === 'number' && typeof prev.timestampSim === 'number'
        ? Math.max(0, f.timestampSim - prev.timestampSim)
        : 0.016;
      cornerTime += dt;

      const speed = f.carState?.speedKph || 0;
      if (idx < entryCut) { entrySum += speed; entryCount += 1; }
      if (idx >= seg.length - exitCut) { exitSum += speed; exitCount += 1; }
      if (speed < minSpeed) minSpeed = speed;

      const brake = f.carState?.brake ?? 0;
      if (brakingStartPct === null && brake > 0.05) {
        brakingStartPct = getLapDistPct(f);
      }

      const throttle = f.carState?.throttle ?? 0;
      if (throttleOnPct === null && throttle > 0.05 && idx > entryCut) {
        throttleOnPct = getLapDistPct(f);
      }
    });

    const entrySpeed = entryCount ? entrySum / entryCount : 0;
    const exitSpeed = exitCount ? exitSum / exitCount : 0;

    const best = bests[cornerId] || null;
    let score = 80;
    let deltaMs = null;
    const cornerTimeMs = cornerTime * 1000;

    if (best && typeof best.timeMs === 'number') {
      deltaMs = cornerTimeMs - best.timeMs;
      // Score as a simple percentile vs best (best = 100, slower reduces score)
      score = Math.max(0, Math.min(100, (best.timeMs / cornerTimeMs) * 100));
    } else {
      // first observation sets baseline; keep default score
      bests[cornerId] = { timeMs: cornerTimeMs, entrySpeed, exitSpeed, minSpeed };
      score = 100;
    }

    // Update bests if this lap improved
    if (!best || cornerTimeMs < best.timeMs) {
      bests[cornerId] = { timeMs: cornerTimeMs, entrySpeed, exitSpeed, minSpeed };
    }

    corners.push({
      id: cornerId,
      name: corner.name,
      type: corner.type || 'unknown',
      timeMs: cornerTimeMs,
      entrySpeed,
      apexSpeed: minSpeed,
      exitSpeed,
      brakingStartPct,
      throttleOnPct,
      score,
      deltaMs
    });
  });

  return { corners, bests };
}

module.exports = {
  computeCornerMetrics,
  selectCornerMap,
  buildOrderedCorners,
};
