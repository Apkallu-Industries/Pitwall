/**
 * iRacing Driver Settings Extractor
 * ==================================
 * Pitwall-ready module for extracting driver identity, session configuration,
 * driving aids, livery, and generating driver fingerprints from OLAP/BLAP files.
 *
 * Usage:
 *   const { extractDriverProfile, extractSessionConfig, generateFingerprint, parseOlapBuffer } = require('./driver-settings-extractor.cjs');
 *
 *   // From file path
 *   const profile = extractDriverProfile('path/to/file.olap');
 *
 *   // From buffer (for integration with live telemetry pipeline)
 *   const parsed = parseOlapBuffer(buffer);
 *   const fingerprint = generateFingerprint(parsed);
 */
const fs = require('fs');
const crypto = require('crypto');
const schema = require('./olap-schema.cjs');

// ===================== UTILITIES =====================

function readStr(buf, offset, length) {
  const end = buf.indexOf(0, offset);
  const realEnd = end >= offset && end < offset + length ? end : offset + length;
  return buf.toString('ascii', offset, realEnd).trim();
}

function parsePaintCSV(str) {
  if (!str || str.length < 3) return null;
  const p = str.split(',');
  if (p.length >= 4) {
    return {
      raw: str,
      index: parseInt(p[0], 10) || 0,
      colors: p.slice(1).map(c => '#' + c),
    };
  }
  return { raw: str, index: 0, colors: [] };
}

function decodeDrivingAids(byte) {
  const known = schema.DRIVING_AIDS[byte];
  if (known) return { ...known, raw: byte };

  // Fallback: decode individual bits
  const aids = { raw: byte, label: 'Custom' };
  for (const [bit, name] of Object.entries(schema.DRIVING_AIDS_BITS)) {
    aids[name] = !!(byte & (1 << parseInt(bit)));
  }
  return aids;
}

function decodeSessionType(byte) {
  const known = schema.SESSION_TYPES[byte];
  if (known) return { ...known, raw: byte };

  return {
    raw: byte,
    name: 'Unknown',
    official: !!(byte & 0x04),
    competitive: !!(byte & 0x20),
  };
}

// ===================== CORE PARSER =====================

/**
 * Parse an OLAP/BLAP buffer into a structured object.
 * @param {Buffer} buf - The raw file buffer
 * @returns {object} Parsed data structure
 */
function parseOlapBuffer(buf) {
  const size = buf.length;

  // === HEADER ===
  const magic = buf.toString('ascii', 0, 4);
  if (magic !== 'OLAP' && magic !== 'BLAP') {
    throw new Error(`Invalid magic: ${magic} (expected OLAP or BLAP)`);
  }

  const result = {
    // File identity
    magic,
    fileType: magic === 'OLAP' ? 'optimal_lap' : 'best_lap',
    formatVersion: buf.readInt32LE(4),
    fileSize: size,

    // Driver identity
    driver: {
      customerID: buf.readInt32LE(0x00C),
      displayName: readStr(buf, 0x010, 64),
      lastName: readStr(buf, 0x15A, 64),
      reversedName: readStr(buf, 0x050, 40),
      initials: readStr(buf, 0x080, 4),
    },

    // Car identity
    car: {
      classID: buf.readInt32LE(0x088),
      uniqueID: buf.readUInt8(0x08C),
      internalName: readStr(buf, 0x090, 64),
      displayName: readStr(buf, 0x4FE, 54),
      categoryCode: buf.readInt32LE(0x0D0),
      classLabel: readStr(buf, 0x0D4, 16),
    },

    // Livery / paint configuration
    livery: {
      carPaint1: parsePaintCSV(readStr(buf, 0x0E4, 32)),
      carPaint2: parsePaintCSV(readStr(buf, 0x104, 32)),
      carPaint3: parsePaintCSV(readStr(buf, 0x124, 32)),
      helmet: parsePaintCSV(readStr(buf, 0x1DE, 34)),
      extraA: buf.readUInt8(0x1DA),
      extraB: buf.readUInt8(0x1DC),
      block2Livery: buf.readUInt8(0x214),
    },

    // Session configuration
    session: {
      type: decodeSessionType(buf.readUInt8(0x3B8)),
      mode: {
        raw: buf.readUInt8(0x144),
        label: schema.SESSION_MODE[buf.readUInt8(0x144)] || 'unknown',
      },
      subMode: buf.readUInt8(0x145),
      sessionID: buf.readInt32LE(0x3B0),
      sessionConfig: buf.readInt32LE(0x3B4),
      sessionCustomerID: buf.readInt32LE(0x3BA),
      isLocal: buf.readInt32LE(0x3BA) > 0,
    },

    // Driving aids and configuration
    drivingConfig: {
      aids: decodeDrivingAids(buf.readUInt8(0x148)),
      physicsMode: buf.readUInt8(0x14A),
      sessionControl: buf.readUInt8(0x14D),
      hudFlags: buf.readUInt8(0x14E),
      cameraMode: buf.readUInt8(0x14F),
      clientConfig: buf.readUInt8(0x152),
      configSubByte: buf.readUInt8(0x153),
      sessionInfo1: buf.readUInt8(0x150),
      sessionInfo2: buf.readUInt8(0x151),
    },

    // Track
    track: {
      path: readStr(buf, 0x534, 64),
      venue: '',
      config: '',
      capacityIndex: buf.readInt32LE(0x5BC),
      capacityLabel: '',
      configFlag: buf.readUInt8(0x204),
      classificationByte: buf.readUInt8(0x27E),
    },

    // Season / build dates
    dates: {
      season1: readStr(buf, 0x57E, 16),
      season2: readStr(buf, 0x58E, 16),
      season3: readStr(buf, 0x59E, 16),
    },

    // Raw flags for advanced analysis
    rawFlags: {
      headerFlags: buf.readInt32LE(0x008),
      flagBlock: buf.slice(0x144, 0x154).toString('hex'),
      block2Mode: buf.readUInt8(0x200),
      sessionSeed: buf.readInt32LE(0x5B4),
      sessionCounter: buf.readInt32LE(0x5B8),
    },
  };

  // Resolve track venue/config
  if (result.track.path) {
    const parts = result.track.path.replace(/\//g, '\\').split('\\');
    result.track.venue = parts[0] || '';
    result.track.config = parts[1] || '';
  }

  // Resolve track capacity label
  result.track.capacityLabel = schema.TRACK_CAPACITY[result.track.capacityIndex] || `Index ${result.track.capacityIndex}`;

  // Resolve car name from unique ID
  result.car.resolvedName = schema.CAR_IDS[result.car.uniqueID] || null;

  return result;
}

// ===================== HIGH-LEVEL EXTRACTORS =====================

/**
 * Extract a complete driver profile from an OLAP/BLAP file.
 * @param {string} filePath - Path to the .olap or .blap file
 * @returns {object} Driver profile
 */
function extractDriverProfile(filePath) {
  const buf = fs.readFileSync(filePath);
  const parsed = parseOlapBuffer(buf);

  return {
    customerID: parsed.driver.customerID,
    displayName: parsed.driver.displayName,
    lastName: parsed.driver.lastName,
    reversedName: parsed.driver.reversedName || null,
    initials: parsed.driver.initials || null,
    livery: {
      car: [parsed.livery.carPaint1, parsed.livery.carPaint2, parsed.livery.carPaint3].filter(Boolean),
      helmet: parsed.livery.helmet,
      extraFlags: { a: parsed.livery.extraA, b: parsed.livery.extraB },
    },
  };
}

/**
 * Extract session configuration and driving aids.
 * @param {string} filePath - Path to the .olap or .blap file
 * @returns {object} Session configuration
 */
function extractSessionConfig(filePath) {
  const buf = fs.readFileSync(filePath);
  const parsed = parseOlapBuffer(buf);

  return {
    sessionType: parsed.session.type,
    sessionMode: parsed.session.mode,
    isLocal: parsed.session.isLocal,
    drivingAids: parsed.drivingConfig.aids,
    physicsMode: parsed.drivingConfig.physicsMode === 0x05 ? 'standard' : parsed.drivingConfig.physicsMode === 0x09 ? 'modified' : `0x${parsed.drivingConfig.physicsMode.toString(16)}`,
    hudMode: parsed.drivingConfig.hudFlags === 0 ? 'standard' : parsed.drivingConfig.hudFlags === 0x01 ? 'delta' : parsed.drivingConfig.hudFlags === 0x20 ? 'race' : `0x${parsed.drivingConfig.hudFlags.toString(16)}`,
    cameraMode: parsed.drivingConfig.cameraMode === 0 ? 'standard' : parsed.drivingConfig.cameraMode === 0x09 ? 'race' : `0x${parsed.drivingConfig.cameraMode.toString(16)}`,
    clientConfig: parsed.drivingConfig.clientConfig,
    car: parsed.car,
    track: parsed.track,
    dates: parsed.dates,
  };
}

// ===================== FINGERPRINTING =====================

/**
 * Generate a driver fingerprint from parsed OLAP/BLAP data.
 * Works even if customerID is stripped/zeroed.
 *
 * Fingerprint levels:
 *   - L1 (strong):  customerID + name → direct identification
 *   - L2 (medium):  paint schemes + helmet → unique per user even without ID
 *   - L3 (weak):    driving config + client build → correlative identification
 *
 * @param {object} parsed - Result from parseOlapBuffer()
 * @returns {object} Fingerprint data
 */
function generateFingerprint(parsed) {
  // L1: Direct identity
  const l1Data = [
    parsed.driver.customerID,
    parsed.driver.displayName,
    parsed.driver.lastName,
  ].join('|');

  // L2: Paint scheme fingerprint (unique per user, survives ID stripping)
  const paintData = [
    parsed.livery.carPaint1?.raw || '',
    parsed.livery.carPaint2?.raw || '',
    parsed.livery.carPaint3?.raw || '',
    parsed.livery.helmet?.raw || '',
    parsed.livery.extraA,
    parsed.livery.extraB,
  ].join('|');

  // L3: Behavioral fingerprint (driving style + client config)
  const behaviorData = [
    parsed.drivingConfig.aids.raw,
    parsed.drivingConfig.physicsMode,
    parsed.drivingConfig.hudFlags,
    parsed.drivingConfig.cameraMode,
    parsed.drivingConfig.clientConfig,
    parsed.drivingConfig.configSubByte,
    parsed.rawFlags.flagBlock,
  ].join('|');

  // Generate hashes
  const hash = (data) => crypto.createHash('sha256').update(data).digest('hex').slice(0, 16);

  return {
    // Direct identity (if available)
    customerID: parsed.driver.customerID,
    driverName: parsed.driver.displayName,

    // Fingerprint hashes
    l1_identity: hash(l1Data),
    l2_livery: hash(paintData),
    l3_behavior: hash(behaviorData),

    // Composite fingerprint (all levels)
    composite: hash(l1Data + '||' + paintData + '||' + behaviorData),

    // Raw components for cross-referencing
    components: {
      paintSchemes: {
        car1: parsed.livery.carPaint1?.raw || null,
        car2: parsed.livery.carPaint2?.raw || null,
        car3: parsed.livery.carPaint3?.raw || null,
        helmet: parsed.livery.helmet?.raw || null,
      },
      drivingAids: parsed.drivingConfig.aids,
      sessionType: parsed.session.type.name,
      clientConfig: parsed.drivingConfig.clientConfig,
    },

    // Match confidence levels
    matchRules: {
      l1_match: 'Same person (customerID + name match)',
      l2_match: 'Very likely same person (paint schemes are unique per account)',
      l3_match: 'Possibly same person (similar driving aids + client config)',
      composite_match: 'Definitive same person across all dimensions',
    },
  };
}

/**
 * Compare two fingerprints and return a match score.
 * @param {object} fp1 - First fingerprint
 * @param {object} fp2 - Second fingerprint
 * @returns {object} Match result
 */
function compareFingerprints(fp1, fp2) {
  const matches = {
    l1_identity: fp1.l1_identity === fp2.l1_identity,
    l2_livery: fp1.l2_livery === fp2.l2_livery,
    l3_behavior: fp1.l3_behavior === fp2.l3_behavior,
    composite: fp1.composite === fp2.composite,
    customerID: fp1.customerID === fp2.customerID && fp1.customerID !== 0,
  };

  let confidence = 0;
  if (matches.customerID) confidence += 40;
  if (matches.l1_identity) confidence += 30;
  if (matches.l2_livery) confidence += 20;
  if (matches.l3_behavior) confidence += 10;

  return {
    matches,
    confidence: Math.min(confidence, 100),
    verdict: confidence >= 70 ? 'SAME_DRIVER' : confidence >= 40 ? 'LIKELY_SAME' : confidence >= 20 ? 'POSSIBLE_MATCH' : 'DIFFERENT',
  };
}

// ===================== BATCH ANALYSIS =====================

/**
 * Analyze all OLAP/BLAP files in a directory tree.
 * Returns driver profiles, session configs, and fingerprints.
 * @param {string} rootDir - Root directory containing track subfolders
 * @returns {object} Complete analysis
 */
function analyzeDirectory(rootDir) {
  const results = {
    files: [],
    driverProfiles: new Map(),
    sessionTypes: {},
    drivingAidSets: {},
    carFingerprints: {},
    trackFingerprints: {},
  };

  const trackFolders = fs.readdirSync(rootDir).filter(f =>
    fs.statSync(require('path').join(rootDir, f)).isDirectory()
  );

  for (const tf of trackFolders) {
    const dir = require('path').join(rootDir, tf);
    const files = fs.readdirSync(dir).filter(f => f.endsWith('.olap') || f.endsWith('.blap'));

    for (const file of files) {
      const filePath = require('path').join(dir, file);
      try {
        const buf = fs.readFileSync(filePath);
        const parsed = parseOlapBuffer(buf);
        const fingerprint = generateFingerprint(parsed);

        const entry = {
          path: `${tf}/${file}`,
          parsed,
          fingerprint,
          profile: {
            customerID: parsed.driver.customerID,
            name: parsed.driver.displayName,
            car: parsed.car.internalName,
            track: tf,
            sessionType: parsed.session.type.name,
            aids: parsed.drivingConfig.aids.label,
            aidsRaw: parsed.drivingConfig.aids.raw,
          },
        };

        results.files.push(entry);

        // Aggregate
        const stKey = parsed.session.type.name;
        results.sessionTypes[stKey] = (results.sessionTypes[stKey] || 0) + 1;

        const aidKey = `0x${parsed.drivingConfig.aids.raw.toString(16).padStart(2, '0')} (${parsed.drivingConfig.aids.label})`;
        results.drivingAidSets[aidKey] = (results.drivingAidSets[aidKey] || 0) + 1;

        // Per-driver profile aggregation
        const driverKey = fingerprint.l1_identity;
        if (!results.driverProfiles.has(driverKey)) {
          results.driverProfiles.set(driverKey, {
            customerID: parsed.driver.customerID,
            name: parsed.driver.displayName,
            fingerprint,
            files: [],
            cars: new Set(),
            tracks: new Set(),
            sessionTypes: new Set(),
            aidConfigs: new Set(),
          });
        }
        const dp = results.driverProfiles.get(driverKey);
        dp.files.push(entry.path);
        dp.cars.add(parsed.car.internalName);
        dp.tracks.add(tf);
        dp.sessionTypes.add(parsed.session.type.name);
        dp.aidConfigs.add(parsed.drivingConfig.aids.label);
      } catch (e) {
        results.files.push({ path: `${tf}/${file}`, error: e.message });
      }
    }
  }

  // Convert Sets to arrays for serialization
  for (const [, dp] of results.driverProfiles) {
    dp.cars = [...dp.cars].sort();
    dp.tracks = [...dp.tracks].sort();
    dp.sessionTypes = [...dp.sessionTypes].sort();
    dp.aidConfigs = [...dp.aidConfigs].sort();
  }

  return results;
}

// ===================== EXPORTS =====================

module.exports = {
  parseOlapBuffer,
  extractDriverProfile,
  extractSessionConfig,
  generateFingerprint,
  compareFingerprints,
  analyzeDirectory,
};
