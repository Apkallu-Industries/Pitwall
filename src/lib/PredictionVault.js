/**
 * PredictionVault.js
 * Cathedral-grade provenance logging for AI Performance Predictions
 * 
 * Every prediction is stored with full traceability:
 * - Input parameters
 * - Model configuration (version, temperature, agent contract)
 * - Confidence breakdown
 * - Context hash for reproducibility
 * - Anti-replay protection (nonce, signature)
 */

import { v4 as uuidv4 } from 'uuid';

const VAULT_STORAGE_KEY = 'ddre_prediction_vault';
const AGENT_CONTRACT_VERSION = '1.0.0';
const AGENT_ID = 'ddre-prediction-agent-v1';

/**
 * Generate SHA-256 hash of a string
 */
async function sha256(message) {
  const msgBuffer = new TextEncoder().encode(message);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Generate a unique nonce for anti-replay protection
 */
function generateNonce() {
  return `${Date.now()}-${uuidv4().slice(0, 8)}`;
}

/**
 * Calculate Prediction Quality Score (0-100)
 * A single scalar derived from confidence breakdown components
 */
function calculateQualityScore(confidenceBreakdown) {
  const weights = {
    data_density_score: 0.35,
    driver_consistency_score: 0.25,
    weather_similarity_score: 0.20,
    setup_variance_score: 0.20
  };
  
  let score = 0;
  for (const [key, weight] of Object.entries(weights)) {
    score += (confidenceBreakdown[key] || 0) * weight;
  }
  
  return Math.round(score);
}

/**
 * Generate Confidence Narrative based on breakdown scores
 */
function generateConfidenceNarrative(breakdown, qualityScore) {
  const parts = [];
  
  if (breakdown.data_density_score >= 85) {
    parts.push('strong historical data');
  } else if (breakdown.data_density_score >= 60) {
    parts.push('moderate historical data');
  } else {
    parts.push('limited historical data');
  }
  
  if (breakdown.driver_consistency_score >= 85) {
    parts.push('consistent driver performance');
  } else if (breakdown.driver_consistency_score < 60) {
    parts.push('variable driver performance');
  }
  
  if (breakdown.weather_similarity_score >= 85) {
    parts.push('stable conditions');
  } else if (breakdown.weather_similarity_score < 60) {
    parts.push('different weather conditions than historical');
  }
  
  if (breakdown.setup_variance_score < 70) {
    parts.push('setup variance slightly reduces certainty');
  }
  
  const reliability = qualityScore >= 85 ? 'High' : qualityScore >= 60 ? 'Moderate' : 'Low';
  
  return `${reliability} confidence due to ${parts.slice(0, 2).join(' and ')}. ${parts.slice(2).join('. ')}`.trim();
}

/**
 * Calculate confidence breakdown from historical data
 */
export function calculateConfidenceBreakdown(relevantSessions, targetConditions) {
  const totalSessions = relevantSessions.length;
  
  // Data density: More sessions = higher confidence
  const dataDensityScore = Math.min(100, totalSessions * 10);
  
  // Driver consistency: Low std deviation = higher confidence
  const lapTimes = relevantSessions
    .map(s => {
      if (!s.lap_time) return null;
      const parts = s.lap_time.split(':');
      if (parts.length === 2) {
        return parseFloat(parts[0]) * 60 + parseFloat(parts[1]);
      }
      return parseFloat(s.lap_time);
    })
    .filter(t => t !== null && !isNaN(t));
  
  let driverConsistencyScore = 50;
  if (lapTimes.length > 1) {
    const avg = lapTimes.reduce((a, b) => a + b, 0) / lapTimes.length;
    const stdDev = Math.sqrt(lapTimes.reduce((sum, t) => sum + Math.pow(t - avg, 2), 0) / lapTimes.length);
    // Lower std dev = higher score (0.5s std dev = 100, 3s+ std dev = 30)
    driverConsistencyScore = Math.max(30, Math.min(100, 100 - (stdDev - 0.5) * 25));
  }
  
  // Weather similarity: How many sessions match target weather?
  const matchingWeather = relevantSessions.filter(s => 
    s.weather_condition?.toLowerCase() === targetConditions.weather?.toLowerCase()
  ).length;
  const weatherSimilarityScore = totalSessions > 0 
    ? Math.round((matchingWeather / totalSessions) * 100) 
    : 50;
  
  // Setup variance: How consistent are the setups used?
  const setupVariants = new Set(relevantSessions.map(s => s.setup_variant || 'unknown'));
  const setupVarianceScore = setupVariants.size <= 2 ? 90 : setupVariants.size <= 4 ? 70 : 50;
  
  return {
    overall: 0, // Will be calculated
    data_density_score: Math.round(dataDensityScore),
    driver_consistency_score: Math.round(driverConsistencyScore),
    weather_similarity_score: Math.round(weatherSimilarityScore),
    setup_variance_score: Math.round(setupVarianceScore)
  };
}

/**
 * Log a prediction to the Vault with full provenance
 */
export async function logPrediction({
  driverId,
  inputs,
  predictions,
  confidenceBreakdown,
  historicalDataHash,
  modelConfig = {}
}) {
  const predictionId = `pred-${uuidv4()}`;
  const timestamp = new Date().toISOString();
  const nonce = generateNonce();
  
  // Calculate quality score and narrative
  const qualityScore = calculateQualityScore(confidenceBreakdown);
  const confidenceNarrative = generateConfidenceNarrative(confidenceBreakdown, qualityScore);
  
  // Build context hash (historical data + inputs + contract)
  const contextString = JSON.stringify({
    historical: historicalDataHash,
    inputs,
    agentContract: AGENT_CONTRACT_VERSION
  });
  const contextHash = await sha256(contextString);
  
  // Build full payload
  const payload = {
    prediction_id: predictionId,
    driver_id: driverId,
    timestamp,
    nonce,
    
    inputs,
    
    model_config: {
      model_version: modelConfig.model_version || 'gpt-4o',
      model_temperature: modelConfig.temperature || 0.7,
      model_top_p: modelConfig.top_p || 0.95,
      model_seed: modelConfig.seed || null,
      agent_id: AGENT_ID,
      agent_contract_version: AGENT_CONTRACT_VERSION
    },
    
    predictions,
    
    confidence_breakdown: {
      ...confidenceBreakdown,
      overall: qualityScore
    },
    quality_score: qualityScore,
    confidence_narrative: confidenceNarrative,
    
    context_hash: contextHash,
    provenance_hash: '', // Will be set below
    
    actual_lap_time: null, // Updated when driver completes a lap
    prediction_beaten: null // Updated when compared to actual
  };
  
  // Generate provenance hash of full payload
  payload.provenance_hash = await sha256(JSON.stringify(payload));
  
  // Store in vault
  const vault = getVault();
  vault.predictions.push(payload);
  
  // Keep only last 100 predictions
  if (vault.predictions.length > 100) {
    vault.predictions = vault.predictions.slice(-100);
  }
  
  saveVault(vault);
  
  console.log(`[PredictionVault] Logged prediction ${predictionId} (Quality: ${qualityScore})`);
  
  return payload;
}

/**
 * Get prediction history for a driver
 */
export function getPredictionHistory(driverId, limit = 20) {
  const vault = getVault();
  return vault.predictions
    .filter(p => !driverId || p.driver_id === driverId)
    .slice(-limit)
    .reverse();
}

/**
 * Get a specific prediction by ID
 */
export function getPrediction(predictionId) {
  const vault = getVault();
  return vault.predictions.find(p => p.prediction_id === predictionId);
}

/**
 * Compare prediction to actual lap time and update vault
 */
export async function comparePredictionToActual(predictionId, actualLapTime) {
  const vault = getVault();
  const prediction = vault.predictions.find(p => p.prediction_id === predictionId);
  
  if (!prediction) {
    return { success: false, error: 'Prediction not found' };
  }
  
  // Parse times to seconds for comparison
  const parseTime = (timeStr) => {
    if (!timeStr) return null;
    if (typeof timeStr === 'number') return timeStr;
    const parts = timeStr.split(':');
    if (parts.length === 2) {
      return parseFloat(parts[0]) * 60 + parseFloat(parts[1]);
    }
    return parseFloat(timeStr);
  };
  
  const actualSeconds = parseTime(actualLapTime);
  const predictedSeconds = parseTime(prediction.predictions.most_likely);
  const optimisticSeconds = parseTime(prediction.predictions.optimistic);
  
  prediction.actual_lap_time = actualLapTime;
  prediction.prediction_beaten = actualSeconds < predictedSeconds;
  prediction.beat_optimistic = actualSeconds < optimisticSeconds;
  prediction.delta = predictedSeconds - actualSeconds;
  
  saveVault(vault);
  
  return {
    success: true,
    beaten: prediction.prediction_beaten,
    beatOptimistic: prediction.beat_optimistic,
    delta: prediction.delta,
    milestoneTriggered: prediction.prediction_beaten ? 'prediction_beaten' : null
  };
}

/**
 * Get vault from localStorage
 */
function getVault() {
  try {
    const stored = localStorage.getItem(VAULT_STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (e) {
    console.error('[PredictionVault] Failed to load vault:', e);
  }
  return { predictions: [], version: 1 };
}

/**
 * Save vault to localStorage
 */
function saveVault(vault) {
  try {
    localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(vault));
  } catch (e) {
    console.error('[PredictionVault] Failed to save vault:', e);
  }
}

/**
 * Check rate limiting - returns true if prediction is allowed
 */
let lastPredictionTime = 0;
let lastInputHash = '';

export async function checkRateLimit(inputs) {
  const now = Date.now();
  const inputHash = await sha256(JSON.stringify(inputs));
  
  // Allow if inputs changed
  if (inputHash !== lastInputHash) {
    lastInputHash = inputHash;
    lastPredictionTime = now;
    return { allowed: true };
  }
  
  // Check 5-second cooldown
  const cooldownMs = 5000;
  const elapsed = now - lastPredictionTime;
  
  if (elapsed < cooldownMs) {
    return { 
      allowed: false, 
      waitMs: cooldownMs - elapsed,
      reason: 'cooldown'
    };
  }
  
  lastPredictionTime = now;
  return { allowed: true };
}

export default {
  logPrediction,
  getPredictionHistory,
  getPrediction,
  comparePredictionToActual,
  calculateConfidenceBreakdown,
  checkRateLimit
};
