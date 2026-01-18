/**
 * LiveAITargetService (The Oracle)
 * Manages proactive AI lap-time targets based on live session context.
 * 
 * Implements bucket-based caching and session-aware auto-triggering.
 */

import { v4 as uuidv4 } from 'uuid';
import { calculateConfidenceBreakdown, logPrediction } from './PredictionVault';
import { callLLM } from '../utils/llmClient';

class LiveAITargetService {
  constructor() {
    this.currentContext = null;
    this.currentTarget = null;
    this.isAnalyzing = false;
    this.listeners = new Set();
    this.cache = new Map(); // Key: track|car|weatherBucket|sessionType
  }

  /**
   * Update session context and trigger analysis if significantly changed
   */
  async updateContext(newContext) {
    if (!newContext?.trackName || !newContext?.carName) return;

    const weatherBucket = this._getWeatherBucket(newContext.trackTemp || 30);
    const sessionType = newContext.sessionType || 'practice';
    
    const contextKey = `${newContext.trackName}|${newContext.carName}|${weatherBucket}|${sessionType}`;
    const oldKey = this.currentContext ? 
      `${this.currentContext.trackName}|${this.currentContext.carName}|${this._getWeatherBucket(this.currentContext.trackTemp)}|${this.currentContext.sessionType}` : null;

    if (contextKey === oldKey && this.currentTarget) {
      return; // No significant change
    }

    console.log(`[LiveAITargetService] Context shift detected: ${contextKey}`);
    this.currentContext = { ...newContext, weatherBucket, sessionType };

    // Check cache first
    if (this.cache.has(contextKey)) {
      console.log(`[LiveAITargetService] Cache hit for ${contextKey}`);
      this.currentTarget = this.cache.get(contextKey);
      this._notify();
      return;
    }

    // Trigger new analysis
    await this.generateTarget();
  }

  /**
   * Generate fresh targets using LLM and historical analysis
   */
  async generateTarget() {
    if (this.isAnalyzing || !this.currentContext) return;

    this.isAnalyzing = true;
    this._notify();

    try {
      const { trackName, carName, trackTemp, airTemp, sessionType, weatherCondition, sessions = [] } = this.currentContext;

      // Filter relevant historical data
      const relevantSessions = sessions.filter(s => 
        s.track_name === trackName && 
        s.car_name === carName
      );

      // Prepare prompt (Simplified version of PerformancePrediction prompt)
      const prompt = this._buildPredictionPrompt(relevantSessions, this.currentContext);
      
      const response = await callLLM(prompt);
      const targets = this._parseTargets(response);

      if (targets.mostLikely) {
        const confidenceBreakdown = calculateConfidenceBreakdown(relevantSessions, {
          weather: weatherCondition || 'dry',
          track_temp: trackTemp || 30,
          air_temp: airTemp || 25
        });

        const vaultEntry = await logPrediction({
          driverId: localStorage.getItem('ddre_steam_id') || 'anonymous',
          inputs: {
            game: 'iracing',
            track: trackName,
            car: carName,
            weather: weatherCondition || 'dry',
            track_temp: trackTemp || 30,
            air_temp: airTemp || 25,
            setup_variant: 'balanced'
          },
          predictions: {
            conservative: targets.conservative,
            most_likely: targets.mostLikely,
            optimistic: targets.optimistic
          },
          confidenceBreakdown,
          historicalDataHash: btoa(JSON.stringify(relevantSessions.slice(0, 5))).slice(0, 32)
        });

        this.currentTarget = {
          ...targets,
          predictionId: vaultEntry.prediction_id,
          qualityScore: vaultEntry.quality_score,
          narrative: vaultEntry.confidence_narrative,
          timestamp: Date.now()
        };

        // Update cache
        const contextKey = `${trackName}|${carName}|${this.currentContext.weatherBucket}|${this.currentContext.sessionType}`;
        this.cache.set(contextKey, this.currentTarget);
      }
    } catch (error) {
      console.error('[LiveAITargetService] Prediction failed:', error);
    } finally {
      this.isAnalyzing = false;
      this._notify();
    }
  }

  /**
   * Subscribe to target updates
   */
  subscribe(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  _notify() {
    const state = {
      isAnalyzing: this.isAnalyzing,
      target: this.currentTarget,
      context: this.currentContext
    };
    this.listeners.forEach(cb => cb(state));
  }

  _getWeatherBucket(temp) {
    // 5-degree increments to prevent minor jitter from resetting AI
    return Math.floor(temp / 5) * 5;
  }

  _parseTargets(text) {
    const targets = { conservative: null, mostLikely: null, optimistic: null };
    const timeRegex = /([0-9]+:[0-9]+\.[0-9]+)/;

    const sections = text.split('\n');
    sections.forEach(line => {
      if (line.toLowerCase().includes('conservative')) {
        const match = line.match(timeRegex);
        if (match) targets.conservative = match[1];
      } else if (line.toLowerCase().includes('most likely')) {
        const match = line.match(timeRegex);
        if (match) targets.mostLikely = match[1];
      } else if (line.toLowerCase().includes('optimistic')) {
        const match = line.match(timeRegex);
        if (match) targets.optimistic = match[1];
      }
    });

    return targets;
  }

  _buildPredictionPrompt(sessions, context) {
    // Simplified prompt for rapid context-aware predictions
    return `You are a Race Engineer. Predict lap times for iRacing session:
    Track: ${context.trackName}
    Car: ${context.carName}
    Temp: ${context.trackTemp}°C
    
    Historical Best: ${sessions[0]?.lap_time || 'Unknown'}
    
    Provide exactly these three targets in format "MM:SS.ms":
    - Conservative: [time]
    - Most Likely: [time]
    - Optimistic: [time]`;
  }
}

export const liveAITargetService = new LiveAITargetService();
