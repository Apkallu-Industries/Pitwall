/**
 * src/lib/intelligence/flowchartSetupAdvisor.ts
 * Ported deterministic logic from Archive.
 */

import { CornerDiagnostic, FlowchartRecommendation, SessionContext } from './types';
import { CORNER_BALANCE_LOGIC, TIRE_TEMP_LOGIC, DIFF_LOGIC } from '../../assets/setup/flowchart-logic';
import { FLOWCHART_LOGIC_COMPLETE, SEBRING_CORNER_KNOWLEDGE } from '../../assets/setup/flowchart-knowledge-complete';
import { getTeachingForParameter, getRecommendedExercise } from '../../assets/setup/racing-setup-knowledge';

export class FlowchartSetupAdvisor {

    public analyzeCorners(
        diagnostics: CornerDiagnostic[],
        _context?: SessionContext
    ): FlowchartRecommendation[] {
        const recommendations: FlowchartRecommendation[] = [];
        const symptomGroups = this.groupBySymptomPattern(diagnostics);

        for (const [pattern, corners] of Array.from(symptomGroups.entries())) {
            const parts = pattern.split('_');
            const cornerType = parts[0] as 'left' | 'right';
            const phase = parts[1] as 'entry' | 'apex' | 'exit';
            const symptom = parts[2] as 'understeer' | 'oversteer';

            const flowchartLogic = CORNER_BALANCE_LOGIC[cornerType]?.[phase]?.[symptom];
            if (!flowchartLogic) continue;

            const affectedCornerNumbers = corners.map(c => c.cornerNumber);
            const avgConfidence = corners.reduce((sum, c) => sum + c.confidence, 0) / corners.length;

            for (const rec of flowchartLogic.recommendations) {
                recommendations.push({
                    parameter: rec.adjustment,
                    currentValue: 'Current Setting',
                    newValue: `${rec.direction === 'increase' ? '+' : '-'} adjustment`,
                    reason: `${rec.desc} — Addressing ${symptom} in ${phase} of ${cornerType} corners`,
                    confidence: this.mapConfidenceLevel(avgConfidence),
                    category: this.categorizeParameter(rec.adjustment),
                    cornerSpecific: true,
                    affectedCorners: affectedCornerNumbers,
                    priority: rec.priority,
                    coaching: flowchartLogic.coaching || '',
                });
            }
        }

        return recommendations.sort((a, b) => a.priority - b.priority);
    }

    public analyzeCornersComplete(
        diagnostics: CornerDiagnostic[],
        trackName: string = 'Sebring'
    ): FlowchartRecommendation[] {
        const recommendations: FlowchartRecommendation[] = [];

        for (const diag of diagnostics) {
            if (diag.symptom === 'neutral') continue;

            let issueCategory: 'Understeer' | 'Oversteer' | 'BrakingInstability' | 'TractionLoss';

            if (diag.symptom === 'understeer') issueCategory = 'Understeer';
            else if (diag.symptom === 'oversteer') issueCategory = 'Oversteer';
            else if (diag.symptom === 'braking_instability') issueCategory = 'BrakingInstability';
            else if (diag.symptom === 'traction_loss') issueCategory = 'TractionLoss';
            else continue;

            const phaseKey = diag.phase.charAt(0).toUpperCase() + diag.phase.slice(1) as 'Entry' | 'Apex' | 'Exit';
            const flowchartLogic = (FLOWCHART_LOGIC_COMPLETE[issueCategory] as any)?.[phaseKey];

            if (!flowchartLogic) continue;

            const trackKey = `T${diag.cornerNumber}` as keyof typeof SEBRING_CORNER_KNOWLEDGE;
            const cornerKnowledge = trackName === 'Sebring' ? SEBRING_CORNER_KNOWLEDGE[trackKey] : null;

            for (const solution of flowchartLogic.solutions) {
                const flowchartPath = `${issueCategory}.${phaseKey}`;

                recommendations.push({
                    parameter: solution.action,
                    currentValue: 'Current Setting',
                    newValue: 'Adjust per recommendation',
                    reason: solution.reasoning,
                    confidence: this.mapConfidenceLevel(diag.confidence),
                    category: this.categorizeParameter(solution.action),
                    cornerSpecific: true,
                    affectedCorners: [diag.cornerNumber],
                    priority: solution.priority,
                    coaching: flowchartLogic.symptoms.join('; '),
                    flowchartPath,
                    reasoning: solution.reasoning,
                    telemetryEvidence: diag.telemetryEvidence,
                    teaching: cornerKnowledge ?
                        `${cornerKnowledge.name}: ${cornerKnowledge.profile}`
                        : undefined
                });
            }
        }

        return recommendations.sort((a, b) => a.priority - b.priority);
    }

    private groupBySymptomPattern(diagnostics: CornerDiagnostic[]): Map<string, CornerDiagnostic[]> {
        const groups = new Map<string, CornerDiagnostic[]>();
        for (const diag of diagnostics) {
            if (diag.symptom === 'neutral') continue;
            const pattern = `${diag.cornerType}_${diag.phase}_${diag.symptom}`;
            if (!groups.has(pattern)) groups.set(pattern, []);
            groups.get(pattern)!.push(diag);
        }
        return groups;
    }

    private mapConfidenceLevel(confidence: number): 'High' | 'Medium' | 'Low' {
        if (confidence >= 0.8) return 'High';
        if (confidence >= 0.5) return 'Medium';
        return 'Low';
    }

    private categorizeParameter(parameter: string): any {
        const lower = parameter.toLowerCase();
        if (lower.includes('arb') || lower.includes('anti-roll')) return 'Geometry';
        if (lower.includes('spring')) return 'Springs';
        if (lower.includes('damper') || lower.includes('bump') || lower.includes('rebound')) return 'Dampers';
        if (lower.includes('pressure') || lower.includes('camber') || lower.includes('toe')) return 'Tires';
        if (lower.includes('wing') || lower.includes('aero')) return 'Aero';
        if (lower.includes('diff') || lower.includes('preload')) return 'Drivetrain';
        if (lower.includes('brake')) return 'Brakes';
        return 'Geometry';
    }

    public enrichWithEbookKnowledge(recommendations: FlowchartRecommendation[]): FlowchartRecommendation[] {
        return recommendations.map(rec => {
            const teaching = getTeachingForParameter(rec.parameter);
            const exercise = getRecommendedExercise(rec.coaching);

            return {
                ...rec,
                teaching,
                exercise: exercise ? {
                    id: exercise.id,
                    title: exercise.title,
                    description: exercise.description,
                    objective: exercise.objective
                } : undefined
            };
        });
    }
}

export const flowchartSetupAdvisor = new FlowchartSetupAdvisor();
