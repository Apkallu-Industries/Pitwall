// adapters/lmu/car-resolver.js
// Dynamic car resolver using LMU REST API /rest/race/car
// Automatically discovers all cars and maps team names → manufacturer/vehicle/class

const axios = require('axios');

class LMUCarResolver {
  constructor(lmuRestUrl = 'http://localhost:6397') {
    this.lmuRestUrl = lmuRestUrl;
    this.carDatabase = new Map(); // Map: baseTeamName → { manufacturer, vehicleName, carClass, examples[] }
    this.isInitialized = false;
    this.initPromise = null;
  }

  /**
   * Initialize car database from LMU REST API
   * @returns {Promise<boolean>} True if successful
   */
  async initialize() {
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = (async () => {
      try {
        console.log('[LMU Car Resolver] Fetching car database from LMU REST API...');
        const response = await axios.get(`${this.lmuRestUrl}/rest/race/car`, { timeout: 5000 });
        
        if (!response.data || !Array.isArray(response.data)) {
          console.warn('[LMU Car Resolver] Invalid response from /rest/race/car');
          return false;
        }

        const cars = response.data;
        console.log(`[LMU Car Resolver] Found ${cars.length} cars`);

        // Build car database
        for (const car of cars) {
          const teamName = car.name; // e.g., "Racing Spirit of Léman 2025 #10:LM 1.11"
          const manufacturer = car.manufacturer; // e.g., "Aston Martin"
          const fullPath = car.fullPathTree; // e.g., "WEC 2025, GT3, Aston Martin Vantage AMR LMGT3"
          
          // Extract vehicle name from fullPathTree (last part)
          const pathParts = fullPath.split(', ');
          const vehicleName = pathParts[pathParts.length - 1]; // e.g., "Aston Martin Vantage AMR LMGT3"
          
          // Extract carClass from fullPathTree (middle part)
          let carClass = 'Unknown';
          if (pathParts.length >= 3) {
            carClass = pathParts[1]; // e.g., "GT3", "Hypercar", "LMP2"
            // Normalize GT3 → LMGT3
            if (carClass === 'GT3') {
              carClass = 'LMGT3';
            }
          }
          
          // Extract base team name (remove version suffix, livery suffix)
          const baseTeamName = this.normalizeTeamName(teamName);
          
          // Store mapping
          if (!this.carDatabase.has(baseTeamName)) {
            this.carDatabase.set(baseTeamName, {
              manufacturer,
              vehicleName,
              carClass,
              examples: []
            });
          }
          
          // Add example
          this.carDatabase.get(baseTeamName).examples.push(teamName);
        }

        console.log(`[LMU Car Resolver] ✅ Loaded ${this.carDatabase.size} unique car mappings`);
        this.isInitialized = true;
        return true;

      } catch (error) {
        if (error.code === 'ECONNREFUSED' || error.code === 'ETIMEDOUT') {
          console.warn('[LMU Car Resolver] ⚠️ LMU REST API not available (game not running)');
        } else {
          console.error('[LMU Car Resolver] ❌ Failed to initialize:', error.message);
        }
        this.isInitialized = false;
        return false;
      }
    })();

    return this.initPromise;
  }

  /**
   * Normalize team name for matching
   * Removes version suffix (e.g., "1.11"), livery suffix (e.g., ":LM")
   * @param {string} teamName - Raw team name from telemetry
   * @returns {string} Normalized team name
   */
  normalizeTeamName(teamName) {
    if (!teamName) return '';
    
    return teamName
      .trim()
      .toLowerCase()
      .replace(/\s+\d+\.\d+$/, '') // Remove version " 1.11"
      .replace(/:\w+$/, ''); // Remove livery suffix ":LM", ":WEC", ":ELMS", etc.
  }

  /**
   * Resolve vehicle name from raw team name
   * @param {string} rawTeamName - Raw team name from telemetry (e.g., "Racing Spirit of Léman 2025 #10:LM")
   * @returns {{ car_name: string, car_class: string } | null}
   */
  resolve(rawTeamName) {
    if (!this.isInitialized || !rawTeamName) {
      return null;
    }

    const normalized = this.normalizeTeamName(rawTeamName);
    const match = this.carDatabase.get(normalized);
    
    if (match) {
      return {
        car_name: match.vehicleName,
        car_class: match.carClass
      };
    }

    // No match found - log for manual mapping
    return null;
  }

  /**
   * Get all unmatched vehicle names for logging
   * @returns {Set<string>}
   */
  getUnmatchedVehicles() {
    // This will be populated externally by telemetry server
    return this.unmatchedVehicles || new Set();
  }

  /**
   * Get resolver statistics
   * @returns {object}
   */
  getStats() {
    return {
      isInitialized: this.isInitialized,
      totalMappings: this.carDatabase.size,
      manufacturers: Array.from(new Set(
        Array.from(this.carDatabase.values()).map(c => c.manufacturer)
      )),
      carClasses: Array.from(new Set(
        Array.from(this.carDatabase.values()).map(c => c.carClass)
      ))
    };
  }
}

module.exports = LMUCarResolver;
