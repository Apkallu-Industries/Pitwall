// Lightweight, client-side setup file analysis for offline/browser mode.
// Provides a heuristic fallback when the Electron binary analyzer isn't available.

const PRESSURE_RANGE = [13, 40];
const CAMBER_RANGE = [-10, -0.1];
const WING_RANGE = [0, 40];
const SPRING_RANGE = [40, 1200];

const clampArray = (arr, limit = 64) => arr.slice(0, limit);

const toHexPreview = (bytes, limit = 512) =>
  Array.from(bytes.slice(0, limit))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join(' ');

const tryReadText = async (file) => {
  try {
    const text = await file.text();
    return text;
  } catch (err) {
    console.warn('[setupLocalAnalyzer] Unable to read text content:', err);
    return '';
  }
};

const extractNumbersFromText = (text) => {
  if (!text) return [];
  return Array.from(text.matchAll(/-?\d+(?:\.\d+)?/g)).map((m) => Number(m[0])).filter((n) => Number.isFinite(n));
};

const extractNumericCandidates = (floats, ints) => {
  const pressures = floats
    .map((value, idx) => ({ value, offset: idx * 4 }))
    .filter(({ value }) => value >= PRESSURE_RANGE[0] && value <= PRESSURE_RANGE[1]);

  const cambers = floats
    .map((value, idx) => ({ value, offset: idx * 4 }))
    .filter(({ value }) => value >= CAMBER_RANGE[0] && value <= CAMBER_RANGE[1]);

  const wings = ints
    .map((value, idx) => ({ value, offset: idx * 4 }))
    .filter(({ value }) => value >= WING_RANGE[0] && value <= WING_RANGE[1]);

  const springs = floats
    .map((value, idx) => ({ value, offset: idx * 4 }))
    .filter(({ value }) => value >= SPRING_RANGE[0] && value <= SPRING_RANGE[1]);

  return {
    pressures,
    cambers,
    wings,
    springs,
  };
};

const analyzeBinaryBuffer = (bytes) => {
  const view = new DataView(bytes.buffer);
  const floats = [];
  const ints = [];

  for (let i = 0; i + 4 <= bytes.length; i += 4) {
    const f = view.getFloat32(i, true);
    if (Number.isFinite(f)) floats.push(f);

    const int = view.getInt32(i, true);
    if (Number.isInteger(int)) ints.push(int);
  }

  return { floats, ints };
};

const parseJSON = (text) => {
  try {
    return JSON.parse(text);
  } catch (e) {
    return null;
  }
};

const parseXML = (text) => {
  // Basic Regex-based XML parameter extraction for PMR
  const items = {};
  const regex = /<param\s+name="([^"]+)"\s+type="([^"]+)"\s+value="([^"]+)"/g;
  let match;
  while ((match = regex.exec(text)) !== null) {
    const key = match[1];
    const val = match[3];
    items[key] = isNaN(val) ? val : Number(val);
  }
  return Object.keys(items).length > 0 ? items : null;
};

const parseINI = (text) => {
  // Basic INI/SVM parser for LMU/rFactor2
  const items = {};
  let currentSection = '';
  const lines = text.split(/\r?\n/);
  lines.forEach(line => {
    line = line.trim();
    if (!line || line.startsWith('//') || line.startsWith(';')) return;
    if (line.startsWith('[') && line.endsWith(']')) {
      currentSection = line.slice(1, -1);
      return;
    }
    const idx = line.indexOf('=');
    if (idx !== -1) {
      const key = line.slice(0, idx).trim();
      let val = line.slice(idx + 1).trim();
      // Remove trailing comments
      val = val.split('//')[0].split(';')[0].trim();
      const fullKey = currentSection ? `${currentSection} > ${key}` : key;
      items[fullKey] = isNaN(val) || val === '' ? val : Number(val);
    }
  });
  return Object.keys(items).length > 0 ? items : null;
};

export async function analyzeSetupFileLocally(file, game = 'unknown') {
  const buffer = new Uint8Array(await file.arrayBuffer());
  const text = await tryReadText(file);
  const gameLower = game?.toLowerCase() || 'unknown';

  // 1. Try structured parsing based on game/format
  let structuredData = null;
  let parseMethod = 'binary-heuristic';

  if (gameLower === 'acc' || text.trim().startsWith('{')) {
    structuredData = parseJSON(text);
    if (structuredData) parseMethod = 'json-parser';
  } 
  
  if (!structuredData && (gameLower === 'pmr' || text.includes('<?xml') || text.includes('<table'))) {
    structuredData = parseXML(text);
    if (structuredData) parseMethod = 'xml-parser';
  }

  if (!structuredData && (gameLower === 'lmu' || text.includes('[GENERAL]'))) {
    structuredData = parseINI(text);
    if (structuredData) parseMethod = 'ini-parser';
  }

  // 2. Perform binary heuristic as fallback/supplement
  const { floats, ints } = analyzeBinaryBuffer(buffer);
  const textNumbers = extractNumbersFromText(text);

  const mergedFloats = floats.length ? floats : textNumbers;
  const mergedInts = ints.length ? ints : textNumbers;

  const candidates = extractNumericCandidates(mergedFloats, mergedInts);

  return {
    success: true,
    source: 'local-fallback',
    method: parseMethod,
    structured: structuredData,
    game,
    fileName: file.name,
    fileSize: file.size,
    previewHex: toHexPreview(buffer),
    previewText: text.slice(0, 1200),
    candidateDetails: {
      pressures: clampArray(candidates.pressures, 16),
      cambers: clampArray(candidates.cambers, 16),
      wings: clampArray(candidates.wings, 16),
      springs: clampArray(candidates.springs, 16),
    },
  };
}

export default analyzeSetupFileLocally;
