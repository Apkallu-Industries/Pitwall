/**
 * The Cathedral Council - Multi-Agent Orchestration
 * Specialized agents for different engineering domains
 */

import { callLLM } from '../utils/llmClient.js';

export class CathedralCouncil {
  /**
   * Orchestrate multiple specialized agents for comprehensive setup analysis
   */
  static async convene(context, feedback, currentSetup, telemetry) {
    console.log('🏛️ Cathedral Council: Convening specialized agents...');

    const agents = [
      { name: 'Mechanical', domain: 'suspension, springs, dampers' },
      { name: 'Aero', domain: 'wings, splitter, rake, downforce' },
      { name: 'Electronics', domain: 'TC, ABS, diff, brake bias' },
      { name: 'DNA', domain: 'driver-specific adaptations' },
      { name: 'Semantic', domain: 'natural language reasoning' }
    ];

    const agentReports = [];

    // Run agents in parallel for efficiency
    const agentPromises = agents.map(agent => 
      this._consultAgent(agent, context, feedback, currentSetup, telemetry)
    );

    const results = await Promise.allSettled(agentPromises);

    for (let i = 0; i < results.length; i++) {
      if (results[i].status === 'fulfilled') {
        agentReports.push({
          agent: agents[i].name,
          domain: agents[i].domain,
          report: results[i].value
        });
      } else {
        agentReports.push({
          agent: agents[i].name,
          domain: agents[i].domain,
          error: results[i].reason.message
        });
      }
    }

    // Synthesize council consensus
    const consensus = this._synthesizeConsensus(agentReports);

    return {
      councilReports: agentReports,
      consensus,
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Consult a specialized agent
   */
  static async _consultAgent(agent, context, feedback, currentSetup, telemetry) {
    const prompt = this._buildAgentPrompt(agent, context, feedback, currentSetup, telemetry);

    try {
      const response = await callLLM(prompt, {
        temperature: 0.3, // Lower temperature for focused domain expertise
        maxTokens: 500
      });

      return {
        analysis: response,
        confidence: this._assessConfidence(response)
      };
    } catch (error) {
      console.error(`[Council] ${agent.name} agent failed:`, error);
      throw error;
    }
  }

  /**
   * Build specialized prompt for each agent
   */
  static _buildAgentPrompt(agent, context, feedback, currentSetup, telemetry) {
    const baseContext = `
You are the ${agent.name} Agent of the Cathedral Council.
Your domain: ${agent.domain}

Track: ${context.track_name}
Car: ${context.car_name}
Game: ${context.game}
Session: ${context.session_type}

Driver Feedback: ${feedback.driver_feedback || 'None'}
Handling Issues: ${feedback.handling_issues?.join(', ') || 'None'}
`;

    const agentSpecificPrompts = {
      Mechanical: `
Focus on suspension geometry, spring rates, damper settings, and ride height.
Analyze mechanical grip and platform stability.
Provide 2-3 specific mechanical adjustments with reasoning.
`,
      Aero: `
Focus on aerodynamic balance, downforce levels, and drag reduction.
Analyze front/rear wing settings and their impact on handling.
Provide 2-3 specific aero adjustments with reasoning.
`,
      Electronics: `
Focus on traction control, ABS, differential settings, and brake bias.
Analyze electronic aids and their interaction with driver inputs.
Provide 2-3 specific electronic adjustments with reasoning.
`,
      DNA: `
Focus on driver-specific preferences and adaptive tuning.
Consider the driver's style markers (braking, rotation, curb usage).
Provide 2-3 DNA-influenced adjustments with reasoning.
`,
      Semantic: `
Provide natural language explanation of the overall setup philosophy.
Explain trade-offs and why certain adjustments work together.
Synthesize insights from mechanical, aero, and electronics domains.
`
    };

    return baseContext + (agentSpecificPrompts[agent.name] || '');
  }

  /**
   * Synthesize consensus from agent reports
   */
  static _synthesizeConsensus(agentReports) {
    const priorities = [];
    const conflicts = [];
    const agreements = [];

    // Extract recommendations from each agent
    for (const report of agentReports) {
      if (report.error) continue;

      // Simple keyword extraction (in production, use more sophisticated NLP)
      const analysis = report.report.analysis || '';
      
      if (analysis.toLowerCase().includes('critical') || analysis.toLowerCase().includes('priority')) {
        priorities.push({
          agent: report.agent,
          recommendation: analysis.substring(0, 200)
        });
      }
    }

    return {
      topPriorities: priorities.slice(0, 3),
      conflicts,
      agreements,
      overallRecommendation: priorities.length > 0 
        ? 'Multiple agents identified critical adjustments - review priorities'
        : 'Council consensus: Setup is well-balanced'
    };
  }

  /**
   * Assess confidence in agent response
   */
  static _assessConfidence(response) {
    const analysis = response.analysis || '';
    
    // Simple heuristics for confidence
    if (analysis.includes('definitely') || analysis.includes('clearly')) {
      return 'high';
    } else if (analysis.includes('might') || analysis.includes('possibly')) {
      return 'medium';
    } else if (analysis.includes('uncertain') || analysis.includes('unclear')) {
      return 'low';
    }
    
    return 'medium';
  }
}
