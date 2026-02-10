/**
 * ACC Setup Mapper (Cathedral-V1)
 * Translates standardized Cathedral-JSON to Assetto Corsa Competizione native JSON.
 */

export class ACCSetupMapper {
  static mapToNative(config) {
    // 1. Initialize ACC structure skeleton
    const native = {
      carName: config.provenance?.car || "gt3_generic",
      basicSetup: {
        tyres: {
          tyreCompound: 0,
          tyrePressure: this._mapCornerData(config.tires?.pressures, 50, (val) => this._parsePressureToACC(val))
        },
        alignment: {
          camber: this._mapCornerData(config.suspension?.camber, 0, (val) => this._parseCamberToACC(val)),
          toe: this._mapCornerData(config.suspension?.toe, 25, (val) => this._parseToeToACC(val)),
          staticCamber: [0, 0, 0, 0], // Ref only
          toeOutLinear: [0, 0, 0, 0], // Ref only
          casterLF: 30,
          casterRF: 30,
          steerRatio: 5
        },
        electronics: {
          tC1: this._parseUnsignedToClick(config.electronics?.tc1, 3),
          tC2: this._parseUnsignedToClick(config.electronics?.tc2, 3),
          abs: this._parseUnsignedToClick(config.electronics?.abs, 3),
          eCUMap: this._parseUnsignedToClick(config.electronics?.ecuMap, 0),
          fuelMix: 0,
          telemetryLaps: 0
        },

        strategy: {
          fuel: 20,
          nPitStops: 0,
          tyreSet: 0,
          frontBrakePadCompound: 0,
          rearBrakePadCompound: 0,
          pitStrategy: [],
          fuelPerLap: 0
        }
      },
      advancedSetup: {
        mechanicalBalance: {
          aRBFront: this._parseSignedToClick(config.suspension?.arbs?.front, 5),
          aRBRear: this._parseSignedToClick(config.suspension?.arbs?.rear, 3),
          wheelRate: this._mapAxleToCorner(config.suspension?.springs, 5, (val) => this._parseSpringToACC(val)),
          bumpStopRateUp: [10, 10, 10, 10],
          bumpStopRateDn: [0, 0, 0, 0],
          bumpStopWindow: [20, 20, 20, 20],
          brakeTorque: 20,
          brakeBias: 25
        },
        dampers: {
          bumpSlow: this._mapAxleToCorner(config.dampers?.slowBump, 10, (val) => this._parseDamperToACC(val)),
          bumpFast: this._mapAxleToCorner(config.dampers?.fastBump, 5, (val) => this._parseDamperToACC(val)),
          reboundSlow: this._mapAxleToCorner(config.dampers?.slowRebound, 10, (val) => this._parseDamperToACC(val)),
          reboundFast: this._mapAxleToCorner(config.dampers?.fastRebound, 5, (val) => this._parseDamperToACC(val))
        },
        aeroBalance: {
          rideHeight: this._mapAxleToCorner(config.suspension?.rideHeight, 5, (val) => this._parseRideHeightToACC(val)),
          rodLength: [0, 0, 0, 0],
          splitter: 0,
          rearWing: this._parseSignedToClick(config.aero?.rearWing, 5),
          brakeDuct: [
            this._parseUnsignedToClick(config.aero?.brakeDucts?.front, 2),
            this._parseUnsignedToClick(config.aero?.brakeDucts?.rear, 2)
          ]
        },
        drivetrain: {
          preload: this._parseUnsignedToClick(config.differential?.preload, 10)
        }
      },
      trackBopType: 0
    };

    return native;
  }

  /**
   * Helper: Maps discrete corner data {fl, fr, rl, rr} to ACC array [FL, FR, RL, RR]
   */
  static _mapCornerData(data, defaultValue, parser) {
    if (!data) return [defaultValue, defaultValue, defaultValue, defaultValue];
    return [
      parser(data.fl),
      parser(data.fr),
      parser(data.rl),
      parser(data.rr)
    ];
  }

  /**
   * Helper: Maps axle data {front, rear} to ACC array [FL, FR, RL, RR]
   */
  static _mapAxleToCorner(data, defaultValue, parser) {
    if (!data) return [defaultValue, defaultValue, defaultValue, defaultValue];
    const f = parser(data.front);
    const r = parser(data.rear);
    return [f, f, r, r];
  }

  // --- ACC-Specific Parsers (Heuristic) ---

  static _parsePressureToACC(val) {
    if (!val) return 50;
    const psi = parseFloat(val);
    // ACC JSON pressure is often (PSI - 19.5) * 10 or similar offset
    // For now, we'll map common race range 26.0 - 27.0 to 50-70 indices
    return Math.round((psi - 20) * 5); 
  }

  static _parseSpringToACC(val) {
    if (!val) return 5;
    const rate = parseFloat(val);
    // Generic GT3: 150 N/mm -> index 5, 130 N/mm -> index 3
    // This is car-dependent, but we use a linear approximation for the mapper
    return Math.max(0, Math.min(20, Math.round((rate - 100) / 10)));
  }

  static _parseCamberToACC(val) {
    if (!val) return 0;
    // ACC 0 is usually most aggressive negative
    return 0; // Placeholder for logic
  }

  static _parseToeToACC(val) {
    return 25; // Placeholder
  }

  static _parseDamperToACC(val) {
    if (!val) return 5;
    return parseInt(val) || 5;
  }

  static _parseRideHeightToACC(val) {
    if (!val) return 10;
    const mm = parseFloat(val);
    // Map 50mm -> index 10 (approx)
    return Math.max(0, Math.round((mm - 40) / 2));
  }

  static _parseSignedToClick(val, defaultValue) {
    if (!val) return defaultValue;
    const match = val.match(/([+-]?\d+)/);
    return match ? parseInt(match[1]) : defaultValue;
  }

  static _parseUnsignedToClick(val, defaultValue) {
    if (!val) return defaultValue;
    const match = val.match(/(\d+)/);
    return match ? parseInt(match[1]) : defaultValue;
  }
}
