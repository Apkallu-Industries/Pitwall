/**
 * Cross-Driver DNA Comparison Service (Phase 7.3)
 * Compare driver DNA profiles for community intelligence
 */

export class CrossDriverDNAService {
  /**
   * Compare driver DNA against community averages
   * @param {Object} driverDNA - Driver's DNA profile
   * @param {Array} communityDNA - Array of community DNA profiles (anonymized)
   * @returns {Object} - Comparison analysis with percentiles
   */
  static async compareToCommu(driverDNA, communityDNA = []) {
    if (!driverDNA || communityDNA.length === 0) {
      return {
        hasComparison: false,
        message: 'Insufficient community data for comparison'
      };
    }

    const comparison = {
      brakingStyle: this._calculatePercentile(driverDNA.brakingStyle, communityDNA.map(d => d.brakingStyle)),
      rotationPreference: this._calculatePercentile(driverDNA.rotationPreference, communityDNA.map(d => d.rotationPreference)),
      curbAggression: this._calculatePercentile(driverDNA.curbAggression, communityDNA.map(d => d.curbAggression))
    };

    // Calculate overall style classification
    const styleProfile = this._classifyDriverStyle(driverDNA, comparison);

    // Find similar drivers
    const similarDrivers = this._findSimilarDrivers(driverDNA, communityDNA);

    return {
      hasComparison: true,
      comparison,
      styleProfile,
      similarDrivers,
      communitySize: communityDNA.length
    };
  }

  /**
   * Calculate percentile ranking
   */
  static _calculatePercentile(value, communityValues) {
    const sorted = [...communityValues].sort((a, b) => a - b);
    const index = sorted.findIndex(v => v >= value);
    const percentile = index === -1 ? 100 : (index / sorted.length) * 100;

    const communityAvg = communityValues.reduce((sum, v) => sum + v, 0) / communityValues.length;
    const delta = ((value - communityAvg) / communityAvg) * 100;

    return {
      value,
      percentile: percentile.toFixed(0),
      communityAverage: communityAvg.toFixed(2),
      delta: delta.toFixed(0),
      interpretation: this._interpretPercentile(percentile)
    };
  }

  /**
   * Interpret percentile ranking
   */
  static _interpretPercentile(percentile) {
    if (percentile >= 90) return 'Elite (Top 10%)';
    if (percentile >= 75) return 'Advanced (Top 25%)';
    if (percentile >= 50) return 'Above Average';
    if (percentile >= 25) return 'Below Average';
    return 'Developing (Bottom 25%)';
  }

  /**
   * Classify overall driver style
   */
  static _classifyDriverStyle(driverDNA, comparison) {
    const profiles = [];

    // Braking style classification
    if (driverDNA.brakingStyle > 0.7) {
      profiles.push({
        trait: 'Braking',
        style: 'Late Braker',
        description: 'You brake later and harder than most drivers',
        icon: '🔥'
      });
    } else if (driverDNA.brakingStyle < 0.3) {
      profiles.push({
        trait: 'Braking',
        style: 'Trail Braker',
        description: 'You prefer smooth, progressive braking',
        icon: '🌊'
      });
    } else {
      profiles.push({
        trait: 'Braking',
        style: 'Balanced Braker',
        description: 'Your braking style is well-balanced',
        icon: '⚖️'
      });
    }

    // Rotation preference classification
    if (driverDNA.rotationPreference > 0.7) {
      profiles.push({
        trait: 'Rotation',
        style: 'Oversteer Hunter',
        description: 'You actively seek aggressive rotation',
        icon: '🌪️'
      });
    } else if (driverDNA.rotationPreference < 0.3) {
      profiles.push({
        trait: 'Rotation',
        style: 'Stability Seeker',
        description: 'You prioritize stable, predictable handling',
        icon: '🛡️'
      });
    } else {
      profiles.push({
        trait: 'Rotation',
        style: 'Neutral Handler',
        description: 'You balance rotation and stability',
        icon: '🎯'
      });
    }

    // Curb aggression classification
    if (driverDNA.curbAggression > 0.7) {
      profiles.push({
        trait: 'Curbs',
        style: 'Curb Rider',
        description: 'You aggressively use every inch of the track',
        icon: '🏎️'
      });
    } else if (driverDNA.curbAggression < 0.3) {
      profiles.push({
        trait: 'Curbs',
        style: 'Smooth Operator',
        description: 'You prefer smooth, conservative lines',
        icon: '🧘'
      });
    } else {
      profiles.push({
        trait: 'Curbs',
        style: 'Tactical User',
        description: 'You use curbs strategically',
        icon: '🎲'
      });
    }

    // Overall archetype
    const archetype = this._determineArchetype(driverDNA);

    return {
      profiles,
      archetype
    };
  }

  /**
   * Determine driver archetype
   */
  static _determineArchetype(driverDNA) {
    const { brakingStyle, rotationPreference, curbAggression } = driverDNA;
    const aggression = (brakingStyle + rotationPreference + curbAggression) / 3;

    if (aggression > 0.75) {
      return {
        name: 'The Warrior',
        description: 'Aggressive, fearless, always on the limit',
        icon: '⚔️',
        famousDriver: 'Similar to: Ayrton Senna, Max Verstappen'
      };
    } else if (aggression > 0.6 && rotationPreference > 0.7) {
      return {
        name: 'The Artist',
        description: 'Fluid, dynamic, loves car rotation',
        icon: '🎨',
        famousDriver: 'Similar to: Gilles Villeneuve, Fernando Alonso'
      };
    } else if (aggression < 0.4 && brakingStyle < 0.4) {
      return {
        name: 'The Professor',
        description: 'Smooth, calculated, consistency over speed',
        icon: '🎓',
        famousDriver: 'Similar to: Alain Prost, Nico Rosberg'
      };
    } else if (brakingStyle > 0.7 && rotationPreference < 0.4) {
      return {
        name: 'The Technician',
        description: 'Precise braking, stable platform',
        icon: '🔧',
        famousDriver: 'Similar to: Sebastian Vettel, Jenson Button'
      };
    } else {
      return {
        name: 'The All-Rounder',
        description: 'Balanced approach, adaptable to conditions',
        icon: '🌟',
        famousDriver: 'Similar to: Lewis Hamilton, Michael Schumacher'
      };
    }
  }

  /**
   * Find similar drivers in community
   */
  static _findSimilarDrivers(driverDNA, communityDNA, limit = 5) {
    const similarities = communityDNA.map((communityDriver, idx) => {
      const distance = this._calculateEuclideanDistance(driverDNA, communityDriver);
      return {
        id: communityDriver.id || `driver_${idx}`,
        similarity: (1 - distance) * 100, // Convert distance to similarity percentage
        dna: communityDriver
      };
    });

    // Sort by similarity and return top matches
    return similarities
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, limit)
      .filter(s => s.similarity > 70); // Only return drivers with >70% similarity
  }

  /**
   * Calculate Euclidean distance between two DNA profiles
   */
  static _calculateEuclideanDistance(dna1, dna2) {
    const diff1 = dna1.brakingStyle - dna2.brakingStyle;
    const diff2 = dna1.rotationPreference - dna2.rotationPreference;
    const diff3 = dna1.curbAggression - dna2.curbAggression;

    return Math.sqrt(diff1 * diff1 + diff2 * diff2 + diff3 * diff3) / Math.sqrt(3);
  }

  /**
   * Generate anonymized community DNA dataset (for testing/demo)
   */
  static generateMockCommunityData(size = 100) {
    const community = [];
    for (let i = 0; i < size; i++) {
      community.push({
        id: `anon_${i}`,
        brakingStyle: Math.random(),
        rotationPreference: Math.random(),
        curbAggression: Math.random()
      });
    }
    return community;
  }

  /**
   * Format comparison for display
   */
  static formatComparisonForDisplay(comparison) {
    if (!comparison.hasComparison) {
      return 'No community data available';
    }

    const lines = [];
    lines.push(`📊 Community Comparison (${comparison.communitySize} drivers):\n`);

    // Braking
    const braking = comparison.comparison.brakingStyle;
    lines.push(`🔥 Braking Style: ${braking.percentile}th percentile`);
    lines.push(`   ${braking.delta > 0 ? '+' : ''}${braking.delta}% vs community average`);
    lines.push(`   ${braking.interpretation}\n`);

    // Rotation
    const rotation = comparison.comparison.rotationPreference;
    lines.push(`🌪️ Rotation Preference: ${rotation.percentile}th percentile`);
    lines.push(`   ${rotation.delta > 0 ? '+' : ''}${rotation.delta}% vs community average`);
    lines.push(`   ${rotation.interpretation}\n`);

    // Curbs
    const curbs = comparison.comparison.curbAggression;
    lines.push(`🏎️ Curb Aggression: ${curbs.percentile}th percentile`);
    lines.push(`   ${curbs.delta > 0 ? '+' : ''}${curbs.delta}% vs community average`);
    lines.push(`   ${curbs.interpretation}\n`);

    // Archetype
    const archetype = comparison.styleProfile.archetype;
    lines.push(`${archetype.icon} Driver Archetype: ${archetype.name}`);
    lines.push(`   ${archetype.description}`);
    lines.push(`   ${archetype.famousDriver}`);

    return lines.join('\n');
  }
}
