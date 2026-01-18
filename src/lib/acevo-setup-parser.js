// acevo-setup-parser.js – converts .carsetup binary into Cathedral‑V1 JSON
// ---------------------------------------------------------------
// This module implements the contract described by the user:
//   parseACEVOSetup(binary: ArrayBuffer | Uint8Array) => ACEVOSetupParserResult

import { decodeProtobuf } from './protobuf-decoder.js';
import { encodeProtobuf } from './protobuf-encoder.js';
import { acevoFieldMap } from './acevo-mapping-dictionary.js';

export function parseACEVOSetup(binary) {
  const buffer = binary instanceof Uint8Array ? binary : new Uint8Array(binary);
  const decodedEntries = decodeProtobuf(buffer);

  // Helper to find value by path (including occurrences)
  function getValueByPath(path, entries) {
    for (const entry of entries) {
      if (entry.path === path) return entry.value;
      if (entry.wireType === 2 && entry.value.type === 'nested') {
        const nested = getValueByPath(path, entry.value.data);
        if (nested !== undefined) return nested;
      }
    }
    return undefined;
  }

  const result = {
    game: "acevo",
    schemaVersion: "1.0",
    parameters: {},
    _raw: decodedEntries // Store for re-emissions
  };

  for (const [cathedralKey, config] of Object.entries(acevoFieldMap)) {
    const rawValue = getValueByPath(config.path, decodedEntries);
    if (rawValue !== undefined) {
      result.parameters[cathedralKey] = config.convert ? config.convert(rawValue) : rawValue;
    }
  }

  return result;
}

/**
 * Regenerates an ACEVO binary buffer from a modified Cathedral setup object.
 * @param {object} cathedralSetup - The normalized setup object (containing _raw structure)
 * @returns {Uint8Array} - The encoded binary buffer (.carsetup)
 */
export function emitACEVOSetup(cathedralSetup) {
  if (!cathedralSetup._raw) {
    throw new Error('Cannot emit setup: Missing original binary structure (_raw)');
  }

  const entries = JSON.parse(JSON.stringify(cathedralSetup._raw)); // Deep clone structure

  // Update entries with new values from parameters
  function updateEntryByPath(path, value, entries) {
    for (const entry of entries) {
      if (entry.path === path) {
        entry.value = value;
        return true;
      }
      if (entry.wireType === 2 && entry.value.type === 'nested') {
        if (updateEntryByPath(path, value, entry.value.data)) return true;
      }
    }
    return false;
  }

  for (const [cathedralKey, config] of Object.entries(acevoFieldMap)) {
    const newValue = cathedralSetup.parameters[cathedralKey];
    if (newValue === undefined) continue;

    // Strip unit strings if present (e.g. "26.5 PSI" -> 26.5)
    let rawValue = newValue;
    if (typeof newValue === 'string') {
      const match = newValue.match(/([+-]?\d*\.?\d+)/);
      if (match) rawValue = parseFloat(match[1]);
    }

    updateEntryByPath(config.path, rawValue, entries);
  }

  return encodeProtobuf(entries);
}
