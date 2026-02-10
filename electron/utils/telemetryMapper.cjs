// telemetryMapper.cjs
// Generic mapper that converts raw telemetry objects to the unified format
// based on a profile mapping (fieldName -> unifiedName).

const PATH_CACHE = new Map();

/**
 * Get value from object by path (e.g., 'a.b[0].c')
 */
function getValueByPath(obj, path) {
  if (!path || !obj) return undefined;
  
  let parts = PATH_CACHE.get(path);
  if (!parts) {
    parts = path.split(/[\.\[\]]/).filter(Boolean);
    PATH_CACHE.set(path, parts);
  }
  
  return parts.reduce((o, key) => (o && o[key] !== undefined ? o[key] : undefined), obj);
}

/**
 * Map raw telemetry data to unified telemetry using a profile.
 * @param {Object} raw - Raw telemetry object from the game.
 * @param {Object} profile - Mapping definition.
 * @returns {Object} Unified telemetry object.
 */
function mapTelemetry(raw, profile) {
  const unified = {};
  for (const [dest, definition] of Object.entries(profile)) {
    // Skip non-mapping metadata (id, ui, etc.)
    if (dest === 'id' || dest === 'ui' || typeof definition === 'function') continue;

    let value;
    if (typeof definition === 'string') {
      // Simple property mapping
      value = raw[definition];
    } else if (typeof definition === 'object' && definition.path) {
      // Advanced mapping with path and optional scale/fallback
      value = getValueByPath(raw, definition.path);
      if (value === undefined && definition.fallback) {
        value = getValueByPath(raw, definition.fallback);
      }
      if (value !== undefined && definition.scale) {
        value = value * definition.scale;
      }
    } else if (typeof definition === 'object') {
       // Nested destination mapping (recursive)
       value = mapTelemetry(raw, definition);
       if (Object.keys(value).length === 0) value = undefined;
    }

    if (value !== undefined) {
      unified[dest] = value;
    }
  }
  return unified;
}

module.exports = { mapTelemetry };
