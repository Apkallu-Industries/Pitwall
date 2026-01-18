/**
 * The Cathedral Bridge - Cross-Sim Setup Translator
 * Converts setups between different simulation formats via Cathedral-V1 JSON
 * READ-ONLY: Does not modify game data or adapters
 */

import { PMRSetupMapper } from './pmr-setup-mapper.js';
import { ACCSetupMapper } from './acc-setup-mapper.js';
import { parseACEVOSetup, emitACEVOSetup } from './acevo-setup-parser.js';

export class CathedralBridge {
  /**
   * Translate a setup from one sim to another
   * @param {Object} sourceSetup - Setup in Cathedral-V1 format or native format
   * @param {String} sourceGame - Source game ('pmr', 'acc', 'acevo', 'lmu')
   * @param {String} targetGame - Target game
   * @returns {Object} - Translated setup with warnings for untranslatable parameters
   */
  static async translate(sourceSetup, sourceGame, targetGame) {
    console.log(`🌉 Cathedral Bridge: ${sourceGame.toUpperCase()} → ${targetGame.toUpperCase()}`);

    // Step 1: Normalize to Cathedral-V1 if needed
    let cathedralSetup = sourceSetup;
    
    if (sourceSetup.schemaVersion !== '1.0') {
      cathedralSetup = await this._normalizeToCathedral(sourceSetup, sourceGame);
    }

    // Step 2: Translate to target format
    const translated = await this._translateFromCathedral(cathedralSetup, targetGame);

    // Step 3: Analyze translation quality
    const analysis = this._analyzeTranslation(cathedralSetup, translated, sourceGame, targetGame);

    return {
      success: true,
      sourceGame,
      targetGame,
      cathedralIntermediate: cathedralSetup,
      translatedSetup: translated,
      analysis
    };
  }

  /**
   * Normalize native setup to Cathedral-V1
   */
  static async _normalizeToCathedral(nativeSetup, game) {
    switch (game.toLowerCase()) {
      case 'pmr':
        return PMRSetupMapper.mapToCathedral(nativeSetup);
      
      case 'acc':
      case 'acevo':
        return ACCSetupMapper.mapToCathedral(nativeSetup);
      
      case 'lmu':
        // LMU uses similar structure to ACC
        return ACCSetupMapper.mapToCathedral(nativeSetup);
      
      default:
        throw new Error(`Unsupported source game: ${game}`);
    }
  }

  /**
   * Translate Cathedral-V1 to target game format
   */
  static async _translateFromCathedral(cathedralSetup, targetGame) {
    const config = cathedralSetup.configurations?.[0] || cathedralSetup;

    switch (targetGame.toLowerCase()) {
      case 'pmr':
        return PMRSetupMapper.mapToNative(config);
      
      case 'acc':
      case 'acevo':
        return ACCSetupMapper.mapToNative(config);
      
      case 'lmu':
        return ACCSetupMapper.mapToNative(config);
      
      default:
        throw new Error(`Unsupported target game: ${targetGame}`);
    }
  }

  /**
   * Analyze translation quality and flag untranslatable parameters
   */
  static _analyzeTranslation(source, target, sourceGame, targetGame) {
    const warnings = [];
    const preserved = [];
    const approximated = [];

    // Game-specific parameter mappings
    const gameFeatures = {
      pmr: ['tire_compound', 'fuel_load', 'brake_ducts'],
      acc: ['tc_level', 'abs_level', 'brake_bias'],
      acevo: ['tc_level', 'abs_level', 'brake_bias', 'tire_compound'],
      lmu: ['fuel_strategy', 'pit_limiter']
    };

    const sourceFeatures = gameFeatures[sourceGame.toLowerCase()] || [];
    const targetFeatures = gameFeatures[targetGame.toLowerCase()] || [];

    // Check for features that don't translate
    for (const feature of sourceFeatures) {
      if (!targetFeatures.includes(feature)) {
        warnings.push({
          parameter: feature,
          reason: `${targetGame.toUpperCase()} does not support this parameter`,
          action: 'Omitted from translation'
        });
      } else {
        preserved.push(feature);
      }
    }

    // Semantic preservation check
    const semanticIntent = this._extractSemanticIntent(source);
    
    return {
      quality: warnings.length === 0 ? 'perfect' : warnings.length < 3 ? 'good' : 'partial',
      preserved,
      approximated,
      warnings,
      semanticIntent,
      recommendation: warnings.length > 0 
        ? 'Review translated setup before use - some parameters were omitted'
        : 'Translation complete with full parameter preservation'
    };
  }

  /**
   * Extract semantic intent from setup (e.g., "aggressive rotation", "stable platform")
   */
  static _extractSemanticIntent(setup) {
    const config = setup.configurations?.[0] || setup;
    const intent = [];

    // Analyze suspension balance
    if (config.suspension) {
      const frontARB = parseFloat(config.suspension.arbs?.front || 0);
      const rearARB = parseFloat(config.suspension.arbs?.rear || 0);
      
      if (frontARB > rearARB * 1.2) {
        intent.push('understeer-biased (stable entry)');
      } else if (rearARB > frontARB * 1.2) {
        intent.push('oversteer-biased (aggressive rotation)');
      } else {
        intent.push('balanced handling');
      }
    }

    // Analyze aero balance
    if (config.aero) {
      const frontWing = parseFloat(config.aero.frontWing || 0);
      const rearWing = parseFloat(config.aero.rearWing || 0);
      
      if (frontWing > rearWing * 1.1) {
        intent.push('front-downforce priority');
      } else if (rearWing > frontWing * 1.1) {
        intent.push('rear-stability priority');
      }
    }

    return intent.length > 0 ? intent : ['neutral setup philosophy'];
  }

  /**
   * Batch translate multiple setups
   */
  static async batchTranslate(setups, sourceGame, targetGame) {
    const results = [];
    
    for (const setup of setups) {
      try {
        const result = await this.translate(setup, sourceGame, targetGame);
        results.push(result);
      } catch (error) {
        results.push({
          success: false,
          error: error.message,
          setup
        });
      }
    }

    return {
      total: setups.length,
      successful: results.filter(r => r.success).length,
      failed: results.filter(r => !r.success).length,
      results
    };
  }
}
