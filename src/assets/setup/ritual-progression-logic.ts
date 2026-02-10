/**
 * RITUAL PROGRESSION LOGIC
 * Determines when a driver has earned the right to 'Rank Up'.
 */
import { ACADEMY_RANKS } from './progression-ranks';
import { SkillProfile } from './academy-types';

export function evaluateRankProgression(skillProfile: SkillProfile, currentRankID: string): string {
  if (!skillProfile) return currentRankID;

  const paceGap = skillProfile.paceGap || 2.0;
  const consistency = skillProfile.consistencyScore || 0;
  const faultFreq = skillProfile.faultFrequency || {};

  // Initiation: INITIATE -> ADEPT
  if (currentRankID === ACADEMY_RANKS.INITIATE.id) {
    if (paceGap <= 1.5 && consistency >= 80) {
      return ACADEMY_RANKS.ADEPT.id;
    }
  }

  // Initiation: ADEPT -> SPECIALIST
  if (currentRankID === ACADEMY_RANKS.ADEPT.id) {
    // Requires low frequency of fundamental faults
    const totalFaults = Object.values(faultFreq).reduce((a: number, b: number) => a + b, 0);
    if (paceGap <= 1.0 && totalFaults < 5) {
      return ACADEMY_RANKS.SPECIALIST.id;
    }
  }

  // Initiation: SPECIALIST -> ARCHITECT
  if (currentRankID === ACADEMY_RANKS.SPECIALIST.id) {
    // Requires elite pace and near-perfect execution
    const hasDigitalFaults = faultFreq['Digital Inputs'] > 0;
    if (paceGap <= 0.5 && !hasDigitalFaults) {
      return ACADEMY_RANKS.ARCHITECT.id;
    }
  }

  return currentRankID; // No change
}
