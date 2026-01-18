/**
 * AI Setup Generator Service (Cathedral-V1)
 * Orchestrates LLM generation with strict validation and provenance anchoring.
 */

import { callLLM } from '../utils/llmClient.js';
import { validateSetupConfig } from './setup-validator.js';
import { AGENT_SYSTEM_PROMPT } from '../assets/setup/setup-audit-agent-spec.ts';
import { PMRSetupMapper } from './pmr-setup-mapper.js';
import { parseACEVOSetup } from './acevo-setup-parser.js';
import { ACCSetupMapper } from './acc-setup-mapper.js';
import { GAME_PHYSICS_CONTEXT } from '../assets/setup/game-physics-knowledge.ts';

export class SetupGeneratorService {
  /**
   * Generates a Cathedral-grade setup report.
   * @param {object} context - Session context (track, car, weather, game, etc.)
   * @param {object} feedback - Driver feedback and handling issues
   * @param {object} currentSetup - Raw current setup data (if available)
   * @param {object} telemetry - Summary telemetry statistics (if available)
   */
  static async generate(context, feedback, currentSetup = null, telemetry = null) {
    console.log('🏛️ Cathedral Generator: Initiating generation sequence...');

    // 1. Handle optional binary ACEVO setup import
    if (context?.binarySetupPath) {
      const fs = require('fs');
      const binary = fs.readFileSync(context.binarySetupPath);
      const parsed = parseACEVOSetup(binary);
      // Merge parsed setup into currentSetup for LLM context
      currentSetup = parsed.setup;
    }
    // 2. Construct the Prompt
    const prompt = this._buildPrompt(context, feedback, currentSetup, telemetry);

    console.log('📜 Cathedral Prompt Scope:', { 
      subjects: feedback.setup_subjects ? Object.keys(feedback.setup_subjects).length : 0,
      issues: feedback.handling_issues?.length || 0 
    });

    try {
      // 2. Call LLM
      const response = await callLLM(prompt);
      
      // 3. Extract and Clean JSON
      let rawReport = this._extractJson(response);
      if (!rawReport) {
        throw new Error('FAILED: LLM output did not contain a valid JSON configuration block.');
      }

      // 4. Anchor Provenance
      rawReport.provenance = {
        track: context.track_name || 'Unknown',
        layout: context.layout || 'GP',
        car: context.car_name || 'Unknown',
        session: context.session_type || 'Practice',
        author: 'DDRE Cathedral-V1 AI',
        timestamp: new Date().toISOString(),
        game: context.game || 'PMR'
      };

      // 5. Auto-Validation Loop
      if (rawReport.configurations) {
        rawReport.configurations.forEach((config, idx) => {
          const result = validateSetupConfig(config);
          
          if (!result.valid) {
            console.warn(`⚠️ Cathedral Validation Warning [Config ${idx}]:`, result.errors);
            // AUTO-REPAIR: Attempt basic normalization if possible
            this._autoRepair(config);
            
            // Re-validate after repair
            const finalResult = validateSetupConfig(config);
            if (!finalResult.valid) {
              console.error(`🛑 Cathedral Validation ERROR [Config ${idx}]:`, finalResult.errors);
              // In a future version, this would trigger a re-prompt loop
            }
          }
        });
      }

      // 6. Generate Native Format (Cached)
      const game = context.game?.toUpperCase() || 'PMR';
      let nativeFormat = null;
      
      if (game === 'PMR') {
        nativeFormat = PMRSetupMapper.mapToNative(rawReport.configurations[0]);
      } else if (game === 'ACC' || game === 'ACEVO') {
        nativeFormat = ACCSetupMapper.mapToNative(rawReport.configurations[0]);
      }


      return {
        fullText: response,
        report: rawReport,
        native: nativeFormat,
        isValid: rawReport.configurations?.every(c => validateSetupConfig(c).valid) || false
      };

    } catch (error) {
      console.error('🛑 Cathedral Generator Failure:', error.message);
      throw error;
    }
  }

  /**
   * Builds the strict Cathedral-V1 prompt
   */
  static _buildPrompt(context, feedback, currentSetup, telemetry) {
    const sessionContext = `
## SESSION CONTEXT:
- Track: ${context.track_name}
- Car: ${context.car_name}
- Game: ${context.game}
- Weather: ${context.weather_condition} (${context.track_temp}°C Track)
${context.targetedArea ? `- Targeted Area: ${context.targetedArea.cornerName}` : ''}
${context.loadCase ? `- Load Case: ${context.loadCase.toUpperCase()}` : ''}
${context.driverDNA ? `- Driver DNA: ${Object.entries(context.driverDNA).map(([k, v]) => `${k.replace('_', ' ')}: ${v}`).join(', ')}` : ''}
`;

    const subjects = feedback.setup_subjects || {};
    const enabledSubjects = [];
    Object.entries(subjects).forEach(([category, items]) => {
      const activeItems = Object.entries(items)
        .filter(([_, enabled]) => enabled)
        .map(([item, _]) => item);
      if (activeItems.length > 0) {
        enabledSubjects.push(`${category}: ${activeItems.join(', ')}`);
      }
    });

    const feedbackSection = `
## DRIVER FEEDBACK:
- Issues: ${(feedback.handling_issues || []).map(i => typeof i === 'string' ? i : i.id).join(', ')}
- Feedback: ${feedback.driver_feedback || 'None'}
${enabledSubjects.length > 0 ? `\n## AREAS OF FOCUS (ACTIVE SUBJECTS):\n${enabledSubjects.join('\n')}` : ''}
`;

    const instructions = `
## INSTRUCTIONS:
1. Speak as a Master Race Engineer.
2. Provide priority analysis and detailed engineering rationale.
3. OUTPUT A PURE JSON BLOCK at the end containing 2 setup variants (Balanced and Stable).
4. USE THE DDRE ENGINEERING DIALECT:
   - Signed: "+X clicks", "-X.XX deg"
   - Unsigned: "X N/mm", "X.X PSI"
5. CITATION: Every change MUST cite a flowchart branch.
6. **STRICT SCOPE ENFORCEMENT (CRITICAL):**
   - You MUST ONLY suggest changes for components listed in the "AREAS OF FOCUS (ACTIVE SUBJECTS)" section below.
   - If a category (e.g., Aerodynamics) is NOT enabled, you are PROHIBITED from suggesting wing, splitter, or duct changes.
   - If an individual item (e.g., Antiroll Bars) is DISABLED within a category, you MUST NOT suggest changes to it.
   - You must still follow all engineering logic and flowcharts, but apply them ONLY to the enabled parameters.
${context.loadCase ? `7. SURGICAL TUNING PROTOCOL (ACTIVE):
   - You are in ${context.loadCase.toUpperCase()} SURGERY mode.
   - ONLY modify parameters relevant to this phase.
   - Prefer 1-3 high-leverage changes over broad sweeps.
   - For EACH change, you MUST explain why it specifically helps the ${context.loadCase} phase of ${context.targetedArea?.cornerName || 'the corner'}.` : ''}
`;

    const PARAMETER_MANIFESTS = {
      ACC: `
## NATIVE PARAMETER MANIFEST (ACC):
- Tyres: pressures (corner), compound
- Alignment: camber (corner), toe (corner), caster (axle), steerRatio
- Electronics: tc1, tc2, abs, ecuMap
- Mechanical: arbs (front/rear), springs (axle), brakeBias, brakeTorque
- Dampers: slowBump (axle), slowRebound (axle), fastBump (axle), fastRebound (axle)
- Aero: rideHeight (axle), rearWing, brakeDucts (axle)
- Drivetrain: preload`,
      PMR: `
## NATIVE PARAMETER MANIFEST (PMR):
- Tires: pressures (corner), choice
- Alignment: camber (corner), toe (corner), caster (front)
- Suspension: spring-rate (corner), spring-platform (ride height), arbs (front/rear)
- Dampers: slow-bump, slow-rebound, fast-bump, fast-rebound (all corner)
- Bumpstops: size (corner), stiffness (corner)
- Differential: preload, ramp-power, ramp-coast, clutches
- Brakes: bias, pressure
- Aero: wing-angle (rear), downforce-scale (front/rear)`
    };

    const gameKey = (context.game || 'PMR').toUpperCase();
    const physics = GAME_PHYSICS_CONTEXT[gameKey] || GAME_PHYSICS_CONTEXT.PMR;
    const manifest = PARAMETER_MANIFESTS[gameKey] || PARAMETER_MANIFESTS.PMR;

    const physicsSection = `
## PHYSICS ENGINE CONTEXT (${gameKey}):
- Tire Model: ${physics.tire_model}
- Optimal Pressure Window: ${physics.pressure_window}
- Optimal Temp Window: ${physics.temperature_window}
- Engine Quirks:
${physics.physics_quirks.map(q => `  * ${q}`).join('\n')}
- Aero Logic: ${physics.aero_logic}
`;

    return `${AGENT_SYSTEM_PROMPT}\n\n${sessionContext}\n${physicsSection}\n${manifest}\n${feedbackSection}\n${instructions}`;
  }

  /**
   * Extracts JSON from Markdown fence
   */
  static _extractJson(text) {
    const match = text.match(/```json\s*([\s\S]*?)\s*```/);
    if (!match) return null;
    try {
      // Basic cleanup of common LLM JSON errors (trailing commas, etc)
      const cleaned = match[1]
        .replace(/,\s*([\]}])/g, '$1') // Trailing commas
        .replace(/\/\/.*/g, '');      // Comments
      return JSON.parse(cleaned);
    } catch (e) {
      console.error('JSON Extraction Error:', e);
      return null;
    }
  }

  /**
   * Performs basic heuristic repairs on common AI unit drifts
   */
  static _autoRepair(config) {
    if (!config.suspension) return;
    
    // Fix Springs (kgf/mm -> N/mm)
    if (config.suspension.springs) {
      ['front', 'rear'].forEach(axle => {
        let val = config.suspension.springs[axle];
        if (typeof val === 'string' && val.includes('kgf/mm')) {
          config.suspension.springs[axle] = val.replace('kgf/mm', 'N/mm');
        }
      });
    }

    // Ensure signs on ARBs
    if (config.suspension.arbs) {
      ['front', 'rear'].forEach(axle => {
        let val = config.suspension.arbs[axle];
        if (typeof val === 'string' && /^[0-9]/.test(val)) {
          config.suspension.arbs[axle] = '+' + val;
        }
      });
    }
  }
}
