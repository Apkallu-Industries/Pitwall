// shared/services/NarrativeEngine.cjs
// Moved from backend/services/NarrativeEngine.cjs

const Narrative = require('../models/Narrative.cjs');
const emitter = require('./backendEmitter.cjs');

/** Helper to format a number as a percentage */
function pct(value) { return `${(value * 100).toFixed(1)}%`; }

/** Build a narrative paragraph from a progression payload */
function buildNarrative(prog) {
  const { skillProfile, deltas, archetype, rigTier, ffbHealth } = prog;
  const axes = Object.keys(skillProfile);
  let bestAxis = axes[0];
  let worstAxis = axes[0];
  axes.forEach(ax => {
    if (deltas[ax] && deltas[ax] > (deltas[bestAxis] || 0)) bestAxis = ax;
    if (deltas[ax] && deltas[ax] < (deltas[worstAxis] || 0)) worstAxis = ax;
  });
  const parts = [];
  if (deltas[bestAxis]) parts.push(`Your ${bestAxis} control improved by ${pct(deltas[bestAxis])} this session.`);
  if (deltas[worstAxis] && deltas[worstAxis] < 0) parts.push(`Your ${worstAxis} discipline slipped by ${pct(Math.abs(deltas[worstAxis]))}.`);
  if (archetype) parts.push(`As a ${archetype}, focusing on ${worstAxis} will bring the biggest gains.`);
  if (ffbHealth && ffbHealth.clipping > 0) {
    parts.push(`FFB clipping was detected in ${ffbHealth.clipping}% of frames – consider easing brake pressure in sector ${ffbHealth.worstSector}.`);
  } else if (rigTier) {
    parts.push(`Your rig tier (${rigTier}) is providing solid feedback – keep exploiting it.`);
  }
  return parts.join(' ');
}

/** Generate and store a narrative for a driver */
async function generateAndStore(driverId, sessionId, progPayload) {
  const text = buildNarrative(progPayload);
  const doc = await Narrative.findOneAndUpdate(
    { driverId, sessionId },
    { $set: { text, timestamp: new Date() } },
    { upsert: true, new: true }
  );
  emitter.emit('driver:narrativeReady', { driverId, text });
  return doc;
}

/** Retrieve the latest narrative for a driver */
async function getLatestNarrative(driverId) {
  const rec = await Narrative.findOne({ driverId }).sort({ timestamp: -1 }).lean();
  return rec ? { ok: true, narrative: rec.text } : { ok: false, error: 'No narrative found' };
}

module.exports = { generateAndStore, getLatestNarrative };
