/**
 * ACE Shared Memory Prober
 * Scans for common and potential Kunos-style shared memory mappings.
 */
const ffi = null;
const ref = { isNull: () => true };
const { Buffer } = require('buffer');
const fs = require('fs');
const path = require('path');

console.warn('[ACEVO-Probe] FFI is disabled to prevent native crashes.');
const kernel32 = {
  OpenFileMappingW: () => null,
  MapViewOfFile: () => null,
  UnmapViewOfFile: () => 0,
  CloseHandle: () => 0
};

const NAMES_TO_PROBE = [
  'Local\\acpmf_physics',
  'Local\\acpmf_graphics',
  'Local\\acpmf_static',
  'Local\\accSharedMemoryPhysics',
  'Local\\accSharedMemoryGraphics',
  'Local\\accSharedMemoryStatic',
  'Local\\ACE_PHYSICS',
  'Local\\ACE_GRAPHICS',
  'Local\\ACE_STATIC',
  'Local\\AssettoCorsaEvoPhysics',
  'Global\\acpmf_physics',
  'Global\\acpmf_graphics',
  'Global\\acpmf_static',
  'acpmf_physics',
  'acpmf_graphics',
  'acpmf_static',
];

function toWideString(str) {
  return Buffer.from(`${str}\0`, 'ucs2');
}

async function probe() {
  console.log('🧪 Starting ACE Shared Memory Probe...');
  console.log('------------------------------------');

  const results = [];

  for (const name of NAMES_TO_PROBE) {
    const wideName = toWideString(name);
    const handle = kernel32.OpenFileMappingW(FILE_MAP_READ, 0, wideName);

    if (!ref.isNull(handle)) {
      console.log(`[FOUND] Mapping: ${name}`);

      // Map the entire section by passing 0 as the size
      const view = kernel32.MapViewOfFile(handle, FILE_MAP_READ, 0, 0, 0);

      if (!ref.isNull(view)) {
        console.log(`  - Successfully mapped view.`);
        results.push({ name, status: 'found', size: 'unknown' });

        // Capture initial 256 bytes for analysis
        const buf = ref.reinterpret(view, 256, 0);
        const dump = buf.toString('hex');
        console.log(`  - Data (first 32 bytes): ${dump.substring(0, 64)}`);

        kernel32.UnmapViewOfFile(view);
      } else {
        console.log(`  - Found handle but failed to map view.`);
        results.push({ name, status: 'handle_only' });
      }

      kernel32.CloseHandle(handle);
    } else {
      // Not found, silent
    }
  }

  if (results.length === 0) {
    console.log('❌ No candidate shared memory blocks found.');
    console.log('Is Assetto Corsa EVO running?');
  } else {
    console.log(`✅ Found ${results.length} blocks!`);

    const resultsPath = path.join(__dirname, 'probe-results.json');
    fs.writeFileSync(resultsPath, JSON.stringify(results, null, 2));
    console.log(`Results saved to: ${resultsPath}`);
  }
}

probe().catch(console.error);
