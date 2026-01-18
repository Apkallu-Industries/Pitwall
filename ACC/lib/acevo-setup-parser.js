// ACEVOSetupParser – converts .carsetup binary into Cathedral‑V1 JSON
// ---------------------------------------------------------------
// This module implements the contract described by the user:
//   parseACEVOSetup(binary: ArrayBuffer | Uint8Array) => ACEVOSetupParserResult
// It relies on the Protobuf decoder defined in decode-carsetup.mjs and the
// mapping dictionary in ./acevo-mapping-dictionary.js.

import { decodeProtobuf } from '../../decode-carsetup.mjs'; // relative to repo root
import { acevoFieldMap } from './acevo-mapping-dictionary.js';

/** Helper to convert raw numeric values to Cathedral units */
function toPSI(value) {
  // ACEVO stores pressure in PSI already (float). Keep one decimal.
  return `${value.toFixed(1)} PSI`;
}
function toDeg(value) {
  return `${value.toFixed(2)}°`;
}
function toPercent(value) {
  return `${value.toFixed(1)}%`;
}
function toNperMM(value) {
  // Assume value is N/m, convert to N/mm (divide by 1000)
  return `${(value / 1000).toFixed(3)} N/mm`;
}

/** Main parser function */
export function parseACEVOSetup(binary) {
  const buffer = binary instanceof Uint8Array ? binary : new Uint8Array(binary);
  const decoded = decodeProtobuf(buffer);

  /** Helper to recursively flatten decoded proto entries into a path -> value map */
  const flatMap = {};
  function flatten(entries) {
    entries.forEach(entry => {
      if (entry.value && typeof entry.value === 'object' && entry.value.type === 'nested') {
        flatten(entry.value.data);
      } else {
        flatMap[entry.path] = entry.value;
      }
    });
  }
  flatten(decoded);

  // Result skeleton
  const result = {
    provenance: {
      track: undefined,
      car: undefined,
      game: 'ACEVO',
      source: 'binary-import',
      timestamp: new Date().toISOString(),
    },
    setup: {},
    raw: { fields: {} },
  };

  // Iterate over mapping dictionary and populate Cathedral JSON
  for (const [catKey, mapping] of Object.entries(acevoFieldMap)) {
    const { path, convert } = mapping;
    const rawVal = flatMap[path];
    if (rawVal === undefined) continue;
    // Store raw for debugging
    result.raw.fields[path] = rawVal;
    // Apply conversion if needed
    const converted = typeof convert === 'function' ? convert(rawVal) : rawVal;
    // Deep assign into result.setup using dot notation
    const parts = catKey.split('.');
    let target = result.setup;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!target[parts[i]]) target[parts[i]] = {};
      target = target[parts[i]];
    }
    target[parts[parts.length - 1]] = converted;
  }

  // Validation placeholder – you can plug the existing validator here
  // if (validateCathedralSetup(result.setup)) { /* ok */ }

  return result;
}

// Export mapping for external use (optional)
export { acevoFieldMap };
