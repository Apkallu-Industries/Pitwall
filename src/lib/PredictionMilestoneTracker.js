/**
 * PredictionMilestoneTracker.js
 * Cathedral-grade milestone tracking for AI Predictions
 * 
 * Core Milestones:
 * - prediction_beaten: Beat most_likely prediction
 * - prediction_accuracy: 5+ predictions within ±0.5s
 * - consistent_improvement: Beat prediction 3x in a row
 * 
 * Meta-Milestones:
 * - prediction_master: Beat predictions on 5 tracks
 * - adaptive_driver: Beat predictions in 3 weather types
 * - prophet_slayer: Beat the optimistic prediction
 */

const MILESTONE_STORAGE_KEY = 'ddre_prediction_milestones';

import { recordEvolutionShift } from './ArchetypeEvolutionService';

/**
 * Milestone and Archetype definitions
 */
const MILESTONE_DEFINITIONS = {
  prediction_beaten: {
    id: 'prediction_beaten',
    name: 'Prediction Surpassed',
    emoji: '🏆',
    description: 'Beat the AI\'s predicted lap time',
    category: 'core',
    mythos: 'The machine spoke, and the driver answered with a faster truth.'
  },
  prediction_accuracy: {
    id: 'prediction_accuracy',
    name: 'Precision Oracle',
    emoji: '🎯',
    description: '5+ predictions within ±0.2s of actual',
    category: 'core',
    threshold: 5,
    mythos: 'A synchronization of soul and silicon. Pace as prophecy.'
  },
  consistent_improvement: {
    id: 'consistent_improvement',
    name: 'Streak Master',
    emoji: '📈',
    description: 'Beat predictions 3 sessions in a row',
    category: 'core',
    threshold: 3,
    mythos: 'Not a flash of speed, but a steady drumbeat of domination.'
  },
  prediction_master: {
    id: 'prediction_master',
    name: 'Prediction Master',
    emoji: '👑',
    description: 'Beat predictions on 5 different tracks',
    category: 'meta',
    threshold: 5,
    mythos: 'The Cathedral has many rooms; they have mastered them all.'
  },
  adaptive_driver: {
    id: 'adaptive_driver',
    name: 'Adaptive Driver',
    emoji: '🧩',
    description: 'Beat predictions in 3 different weather conditions',
    category: 'meta',
    threshold: 3,
    mythos: 'Speed is relative. Adaptability is absolute.'
  },
  prophet_slayer: {
    id: 'prophet_slayer',
    name: 'Prophet Slayer',
    emoji: '🔮',
    description: 'Beat the OPTIMISTIC prediction',
    category: 'legendary',
    mythos: 'They have found time in the impossible gap. They have slain the prophet.'
  }
};

const ARCHETYPE_DEFINITIONS = {
  oracle: {
    id: 'oracle',
    name: 'The Oracle',
    emoji: '🔮',
    description: 'Surgical consistency. Matches theoretical pace with zero deviation.',
    commentary: 'The Oracle reflects the machine with terrifying clarity. Their lines are not driven—they are calculated.'
  },
  relentless: {
    id: 'relentless',
    name: 'The Relentless',
    emoji: '⚡',
    description: 'Thrives on rhythmic domination and clean, sustainable speed.',
    commentary: 'Like a storm front advancing across the circuit, The Relentless does not stop. They have found the rhythm of the Cathedral.'
  },
  architect: {
    id: 'architect',
    name: 'The Architect',
    emoji: '👑',
    description: 'Versatility across all circuits and conditions.',
    commentary: 'To The Architect, every circuit is a blueprint already memorized. They understand the underlying geometry of racing.'
  },
  prophet_slayer: {
    id: 'prophet_slayer',
    name: 'The Prophet Slayer',
    emoji: '🔥',
    description: 'Transcends the model, finding pace deemed statistically improbable.',
    commentary: 'The Oracle was wrong. The Prophet Slayer has transcended the model. They are driving in a dimension the AI cannot yet calculate.'
  }
};

/**
 * Get milestone data from storage
 */
function getMilestoneData() {
  try {
    const stored = localStorage.getItem(MILESTONE_STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (e) {
    console.error('[MilestoneTracker] Failed to load data:', e);
  }
  return {
    unlocked: {},
    archetype: null,
    progress: {
      beaten_count: 0,
      accurate_predictions: 0,
      current_streak: 0,
      tracks_beaten: [],
      weather_beaten: [],
      prophet_slayer_count: 0,
      total_quality_score: 0,
      prediction_count: 0
    }
  };
}

/**
 * Save milestone data
 */
function saveMilestoneData(data) {
  try {
    localStorage.setItem(MILESTONE_STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.error('[MilestoneTracker] Failed to save data:', e);
  }
}

/**
 * Detect current driver archetype based on unlocks and stats
 */
function detectArchetype(data) {
  const unlocks = data.unlocked;
  const progress = data.progress;
  const avgQuality = progress.prediction_count > 0 ? progress.total_quality_score / progress.prediction_count : 0;

  // 1. The Prophet Slayer (2+ Optimistic beats)
  if (progress.prophet_slayer_count >= 2) return ARCHETYPE_DEFINITIONS.prophet_slayer;

  // 2. The Architect (Prediction Master + Adaptive Driver)
  if (unlocks.prediction_master && unlocks.adaptive_driver) return ARCHETYPE_DEFINITIONS.architect;

  // 3. The Oracle (Precision Oracle + High Data Density/Consistency)
  if (unlocks.prediction_accuracy && avgQuality >= 90) return ARCHETYPE_DEFINITIONS.oracle;

  // 4. The Relentless (Streak Master)
  if (unlocks.consistent_improvement) return ARCHETYPE_DEFINITIONS.relentless;

  return null;
}

/**
 * Check if a milestone is unlocked
 */
export function isMilestoneUnlocked(milestoneId) {
  const data = getMilestoneData();
  return !!data.unlocked[milestoneId];
}

/**
 * Get all unlocked milestones
 */
export function getUnlockedMilestones() {
  const data = getMilestoneData();
  return Object.keys(data.unlocked).map(id => ({
    ...MILESTONE_DEFINITIONS[id],
    unlockedAt: data.unlocked[id]
  }));
}

/**
 * Get current archetype
 */
export function getCurrentArchetype() {
  const data = getMilestoneData();
  return data.archetype ? ARCHETYPE_DEFINITIONS[data.archetype] : null;
}

/**
 * Get milestone progress
 */
export function getMilestoneProgress() {
  const data = getMilestoneData();
  
  return {
    prediction_accuracy: {
      current: data.progress.accurate_predictions,
      required: MILESTONE_DEFINITIONS.prediction_accuracy.threshold,
      percent: Math.min(100, (data.progress.accurate_predictions / MILESTONE_DEFINITIONS.prediction_accuracy.threshold) * 100)
    },
    consistent_improvement: {
      current: data.progress.current_streak,
      required: MILESTONE_DEFINITIONS.consistent_improvement.threshold,
      percent: Math.min(100, (data.progress.current_streak / MILESTONE_DEFINITIONS.consistent_improvement.threshold) * 100)
    },
    prediction_master: {
      current: data.progress.tracks_beaten.length,
      required: MILESTONE_DEFINITIONS.prediction_master.threshold,
      percent: Math.min(100, (data.progress.tracks_beaten.length / MILESTONE_DEFINITIONS.prediction_master.threshold) * 100)
    },
    adaptive_driver: {
      current: data.progress.weather_beaten.length,
      required: MILESTONE_DEFINITIONS.adaptive_driver.threshold,
      percent: Math.min(100, (data.progress.weather_beaten.length / MILESTONE_DEFINITIONS.adaptive_driver.threshold) * 100)
    }
  };
}

/**
 * Record a prediction result and check for milestones
 * Returns array of newly unlocked milestones/archetypes
 */
export function recordPredictionResult({
  predictionId,
  actualLapTime,
  predictedLapTime,
  optimisticLapTime,
  track,
  weather,
  delta,
  qualityScore = 0
}) {
  const data = getMilestoneData();
  const newlyUnlocked = [];
  
  const beaten = delta > 0; // delta = predicted - actual, positive means beaten
  const beatOptimistic = optimisticLapTime && actualLapTime < optimisticLapTime;
  const accurate = Math.abs(delta) <= 0.2; // Precision Oracle threshold: 0.2s
  
  // Update stats
  data.progress.prediction_count++;
  data.progress.total_quality_score += qualityScore;
  
  // Update progress
  if (beaten) {
    data.progress.beaten_count++;
    data.progress.current_streak++;
    
    // Track unique tracks beaten
    if (track && !data.progress.tracks_beaten.includes(track)) {
      data.progress.tracks_beaten.push(track);
    }
    
    // Track unique weather conditions beaten
    if (weather && !data.progress.weather_beaten.includes(weather)) {
      data.progress.weather_beaten.push(weather);
    }
    
    // Check prediction_beaten (first-time unlock)
    if (!data.unlocked.prediction_beaten) {
      data.unlocked.prediction_beaten = new Date().toISOString();
      newlyUnlocked.push({ ...MILESTONE_DEFINITIONS.prediction_beaten, track, delta });
    }
    
    // Check consistent_improvement (streak)
    if (data.progress.current_streak >= MILESTONE_DEFINITIONS.consistent_improvement.threshold && 
        !data.unlocked.consistent_improvement) {
      data.unlocked.consistent_improvement = new Date().toISOString();
      newlyUnlocked.push(MILESTONE_DEFINITIONS.consistent_improvement);
    }
    
    // Check prediction_master (5 tracks)
    if (data.progress.tracks_beaten.length >= MILESTONE_DEFINITIONS.prediction_master.threshold &&
        !data.unlocked.prediction_master) {
      data.unlocked.prediction_master = new Date().toISOString();
      newlyUnlocked.push(MILESTONE_DEFINITIONS.prediction_master);
    }
    
    // Check adaptive_driver (3 weather types)
    if (data.progress.weather_beaten.length >= MILESTONE_DEFINITIONS.adaptive_driver.threshold &&
        !data.unlocked.adaptive_driver) {
      data.unlocked.adaptive_driver = new Date().toISOString();
      newlyUnlocked.push(MILESTONE_DEFINITIONS.adaptive_driver);
    }
  } else {
    // Streak broken
    data.progress.current_streak = 0;
  }
  
  // Check accurate predictions
  if (accurate) {
    data.progress.accurate_predictions++;
    
    if (data.progress.accurate_predictions >= MILESTONE_DEFINITIONS.prediction_accuracy.threshold &&
        !data.unlocked.prediction_accuracy) {
      data.unlocked.prediction_accuracy = new Date().toISOString();
      newlyUnlocked.push(MILESTONE_DEFINITIONS.prediction_accuracy);
    }
  }
  
  // Check prophet_slayer (beat optimistic)
  if (beatOptimistic) {
    data.progress.prophet_slayer_count++;
    if (!data.unlocked.prophet_slayer) {
      data.unlocked.prophet_slayer = new Date().toISOString();
      newlyUnlocked.push({ ...MILESTONE_DEFINITIONS.prophet_slayer, track, delta });
    }
  }
  
  // Archetype Check
  const oldArchetype = data.archetype;
  const newArch = detectArchetype(data);
  if (newArch && newArch.id !== oldArchetype) {
    data.archetype = newArch.id;
    newlyUnlocked.push({ ...newArch, isArchetype: true });

    // Record the evolution shift
    recordEvolutionShift({
      oldArchetype: oldArchetype ? ARCHETYPE_DEFINITIONS[oldArchetype] : null,
      newArchetype: newArch,
      catalyst: beaten ? `Defeated the machine at ${track}` : `Synchronized at ${track}`,
      performanceData: { track, weather, delta, qualityScore }
    });
  }
  
  saveMilestoneData(data);
  
  console.log(`[MilestoneTracker] Recorded result: beaten=${beaten}, accurate=${accurate}, newMilestones=${newlyUnlocked.length}`);
  
  return newlyUnlocked;
}

/**
 * Get milestone definition by ID
 */
export function getMilestoneDefinition(milestoneId) {
  return MILESTONE_DEFINITIONS[milestoneId];
}

/**
 * Get all milestone definitions
 */
export function getAllMilestoneDefinitions() {
  return Object.values(MILESTONE_DEFINITIONS);
}

export default {
  isMilestoneUnlocked,
  getUnlockedMilestones,
  getCurrentArchetype,
  getMilestoneProgress,
  recordPredictionResult,
  getMilestoneDefinition,
  getAllMilestoneDefinitions
};
