// adapters/lmu/track-registry.js
// LMU track name mapping and identification
// Auto-maps internal track IDs to display names

const TRACK_REGISTRY = {
  // 2023 WEC Season
  'Sebring_2023': {
    displayName: 'Sebring International Raceway',
    country: 'USA',
    length: 6019, // meters
    year: 2023,
    series: 'WEC'
  },
  'PortimaoWEC_2023': {
    displayName: 'Autódromo Internacional do Algarve',
    country: 'Portugal',
    length: 4684,
    year: 2023,
    series: 'WEC'
  },
  'Spa_2023': {
    displayName: 'Circuit de Spa-Francorchamps',
    country: 'Belgium',
    length: 7004,
    year: 2023,
    series: 'WEC'
  },
  'LeMans_2023': {
    displayName: 'Circuit de la Sarthe',
    country: 'France',
    length: 13626,
    year: 2023,
    series: 'WEC',
    nickname: '24 Hours of Le Mans',
    aliases: ['Le Mans', 'Sarthe']
  },
  'Monza_2023': {
    displayName: 'Autodromo Nazionale di Monza',
    country: 'Italy',
    length: 5793,
    year: 2023,
    series: 'WEC'
  },
  'FujiWEC_2023': {
    displayName: 'Fuji Speedway',
    country: 'Japan',
    length: 4563,
    year: 2023,
    series: 'WEC'
  },
  'BahrainWEC_2023': {
    displayName: 'Bahrain International Circuit',
    country: 'Bahrain',
    length: 5412,
    year: 2023,
    series: 'WEC'
  },
  
  // 2024 WEC Season
  'Qatar_2024': {
    displayName: 'Lusail International Circuit',
    country: 'Qatar',
    length: 5380,
    year: 2024,
    series: 'WEC'
  },
  'ImolaWEC_2024': {
    displayName: 'Autodromo Enzo e Dino Ferrari',
    country: 'Italy',
    length: 4909,
    year: 2024,
    series: 'WEC',
    nickname: 'Imola'
  },
  'CotAWEC_2024': {
    displayName: 'Circuit of the Americas',
    country: 'USA',
    length: 5513,
    year: 2024,
    series: 'WEC',
    nickname: 'COTA'
  },
  'Interlagos_2024': {
    displayName: 'Autódromo José Carlos Pace',
    country: 'Brazil',
    length: 4309,
    year: 2024,
    series: 'WEC',
    nickname: 'Interlagos'
  },
  
  // 2025 Tracks
  'Silverstone_2025': {
    displayName: 'Silverstone Circuit',
    country: 'United Kingdom',
    length: 5891,
    year: 2025,
    series: 'WEC'
  },
  
  // Showroom/Special
  'Showroom_2023': {
    displayName: 'LMU Showroom',
    country: 'Virtual',
    length: 0,
    year: 2023,
    series: 'Showroom'
  },
  'LMU_Showroom_2025': {
    displayName: 'LMU Showroom 2025',
    country: 'Virtual',
    length: 0,
    year: 2025,
    series: 'Showroom'
  }
};

/**
 * Track resolver for LMU circuits
 * Maps internal folder names to display names and metadata
 */
class LMUTrackResolver {
  constructor() {
    this.registry = TRACK_REGISTRY;
  }
  
  /**
   * Resolve track information from any identifier
   * @param {string} trackId - Track folder name, display name, or partial match
   * @returns {Object|null} Track info or null if not found
   */
  resolve(trackId) {
    if (!trackId) return null;
    
    const normalized = trackId.toLowerCase().trim();
    
    // Direct match on folder name
    const directMatch = Object.keys(this.registry).find(
      key => key.toLowerCase() === normalized
    );
    if (directMatch) {
      return {
        folderId: directMatch,
        ...this.registry[directMatch]
      };
    }
    
    // Match on display name
    const displayMatch = Object.keys(this.registry).find(
      key => this.registry[key].displayName.toLowerCase() === normalized
    );
    if (displayMatch) {
      return {
        folderId: displayMatch,
        ...this.registry[displayMatch]
      };
    }
    
    // Partial match (for REST API trackName fields)
    const partialMatch = Object.keys(this.registry).find(key => {
      const display = this.registry[key].displayName.toLowerCase();
      const folder = key.toLowerCase();
      return display.includes(normalized) || 
             normalized.includes(display) ||
             folder.includes(normalized) ||
             normalized.includes(folder);
    });
    
    if (partialMatch) {
      return {
        folderId: partialMatch,
        ...this.registry[partialMatch]
      };
    }
    
    // Nickname match
    const nicknameMatch = Object.keys(this.registry).find(key => {
      const nickname = this.registry[key].nickname?.toLowerCase();
      return nickname && (nickname === normalized || normalized.includes(nickname));
    });
    
    if (nicknameMatch) {
      return {
        folderId: nicknameMatch,
        ...this.registry[nicknameMatch]
      };
    }
    
    // Alias match
    const aliasMatch = Object.keys(this.registry).find(key => {
      const aliases = this.registry[key].aliases || [];
      return aliases.some(alias => alias.toLowerCase() === normalized || normalized.includes(alias.toLowerCase()));
    });
    
    if (aliasMatch) {
      return {
        folderId: aliasMatch,
        ...this.registry[aliasMatch]
      };
    }
    
    return null;
  }
  
  /**
   * Get all tracks by series
   * @param {string} series - 'WEC', 'Showroom', etc.
   * @returns {Array} Array of track objects
   */
  getBySeries(series) {
    return Object.entries(this.registry)
      .filter(([_, track]) => track.series === series)
      .map(([folderId, track]) => ({ folderId, ...track }));
  }
  
  /**
   * Get all tracks by year
   * @param {number} year - 2023, 2024, 2025, etc.
   * @returns {Array} Array of track objects
   */
  getByYear(year) {
    return Object.entries(this.registry)
      .filter(([_, track]) => track.year === year)
      .map(([folderId, track]) => ({ folderId, ...track }));
  }
  
  /**
   * Get all available tracks
   * @returns {Array} Array of all track objects
   */
  getAll() {
    return Object.entries(this.registry)
      .map(([folderId, track]) => ({ folderId, ...track }));
  }
  
  /**
   * Get resolver statistics
   * @returns {Object} Stats about loaded tracks
   */
  getStats() {
    const tracks = this.getAll();
    const series = [...new Set(tracks.map(t => t.series))];
    const years = [...new Set(tracks.map(t => t.year))].sort();
    const countries = [...new Set(tracks.map(t => t.country))].sort();
    
    return {
      totalTracks: tracks.length,
      series,
      years,
      countries: countries.length,
      byYear: years.reduce((acc, year) => {
        acc[year] = tracks.filter(t => t.year === year).length;
        return acc;
      }, {}),
      bySeries: series.reduce((acc, s) => {
        acc[s] = tracks.filter(t => t.series === s).length;
        return acc;
      }, {})
    };
  }
  
  /**
   * Format track name for display
   * @param {string} trackId - Track identifier
   * @param {boolean} includeCountry - Include country in output
   * @returns {string} Formatted track name
   */
  format(trackId, includeCountry = false) {
    const track = this.resolve(trackId);
    if (!track) return trackId;
    
    let name = track.displayName;
    if (includeCountry && track.country !== 'Virtual') {
      name += ` (${track.country})`;
    }
    return name;
  }
}

// Export for Node.js
if (typeof module !== 'undefined' && module.exports) {
  module.exports = LMUTrackResolver;
}

// Browser global
if (typeof window !== 'undefined') {
  window.LMUTrackResolver = LMUTrackResolver;
}
