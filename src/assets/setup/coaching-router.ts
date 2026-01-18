/**
 * COACHING ROUTER
 * Orchestrates specialist agents based on query intent and telemetry context.
 */

export const AGENT_TYPES = {
  MASTER: 'MASTER',       // Principles, Ethics
  ANALYST: 'ANALYST',     // Raw Telemetry, Fault Detection
  HISTORIAN: 'HISTORIAN', // Track Graph, Reference Points
  ENGINEER: 'ENGINEER',   // Setup, Mechanics (Locked behind Skill)
  PROCTOR: 'PROCTOR'      // Phase 6: The Gauntlet Enforcer
};

export function routeCoachingQuery(query, context) {
  const q = query.toLowerCase();
  const paceGap = context.paceGap || 5.0; // Default to high gap if unknown
  const isTrialActive = context.isTrialActive || false;

  // Rule 0: Trial Proctor Override (Phase 6)
  if (isTrialActive) {
    return AGENT_TYPES.PROCTOR;
  }

  // Rule 1: Master Coach is Always Available (Tier 1)
  // If paceGap > 1.5s, ONLY allow Master Coach for Principles
  if (paceGap > 1.5) {
    return AGENT_TYPES.MASTER;
  }

  // Rule 2: Awareness Tier (Tier 2) - Analyst & Historian
  // Unlocked if paceGap <= 1.5s
  if (paceGap <= 1.5) {
    // Historian: Direct corner questions or reference point requests
    if (q.includes('corner') || q.includes('turn') || q.includes('t1') || q.includes('reference') || q.includes('apex')) {
      return AGENT_TYPES.HISTORIAN;
    }
    
    // Analyst: Specific performance numbers or G-load questions
    if (q.includes('telemetry') || q.includes('speed') || q.includes('lat g') || q.includes('stats')) {
      return AGENT_TYPES.ANALYST;
    }
  }

  // Rule 3: Engineering Tier (Tier 3) - Race Engineer
  // ONLY unlocked if paceGap < 0.5s
  if (paceGap < 0.5) {
    if (q.includes('setup') || q.includes('wing') || q.includes('spring') || q.includes('dampers')) {
      return AGENT_TYPES.ENGINEER;
    }
  }
  
  // Default to Master Coach for Principles
  return AGENT_TYPES.MASTER;
}

/**
 * Builds the combined system prompt for the orchestrated response.
 */
export function getOrchestratedPrompt(agentType, sessionContext) {
  // This will be used in CoachingChatbot to switch context dynamically
  return agentType;
}
