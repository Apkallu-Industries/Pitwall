/**
 * ArchetypeEvolutionService.js
 * Cathedral-grade identity tracking and shift analysis.
 * Records the 'Cala' (Catalyst) of every mythic evolution.
 */

const EVOLUTION_STORAGE_KEY = 'ddre_archetype_evolution';

/**
 * Get evolution history from storage
 */
export function getEvolutionHistory() {
  try {
    const stored = localStorage.getItem(EVOLUTION_STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch (e) {
    console.error('[EvolutionService] Failed to load history:', e);
    return [];
  }
}

/**
 * Record a new archetype shift
 * @param {Object} shift - { oldArchetype, newArchetype, catalyst, performanceData }
 */
export function recordEvolutionShift({ oldArchetype, newArchetype, catalyst, performanceData }) {
  const history = getEvolutionHistory();
  
  const newEntry = {
    id: `evo-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    timestamp: new Date().toISOString(),
    from: oldArchetype ? oldArchetype.id : 'untethered',
    to: newArchetype.id,
    catalyst: catalyst || 'The Prophet Spoke',
    mythos: newArchetype.commentary,
    performance: performanceData || {}
  };

  history.push(newEntry);
  
  try {
    localStorage.setItem(EVOLUTION_STORAGE_KEY, JSON.stringify(history));
    console.log(`[EvolutionService] 🧬 Evolution Recorded: ${newEntry.from} -> ${newEntry.to}`);
    return newEntry;
  } catch (e) {
    console.error('[EvolutionService] Failed to save shift:', e);
    return null;
  }
}

/**
 * Get the total 'Sim Diversity' score
 */
export function calculateSimDiversity(history) {
  const uniqueSims = new Set();
  history.forEach(entry => {
    if (entry.performance?.game) {
      uniqueSims.add(entry.performance.game);
    }
  });
  return uniqueSims.size;
}

/**
 * Get evolution statistics
 */
export function getEvolutionStats() {
  const history = getEvolutionHistory();
  return {
    totalShifts: history.length,
    simDiversity: calculateSimDiversity(history),
    firstShift: history.length > 0 ? history[0].timestamp : null,
    latestShift: history.length > 0 ? history[history.length - 1].timestamp : null
  };
}

export default {
  getEvolutionHistory,
  recordEvolutionShift,
  getEvolutionStats
};
