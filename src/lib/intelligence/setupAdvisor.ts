/**
 * src/lib/intelligence/setupAdvisor.ts
 * Rule-based setup expert.
 */

import { SessionContext, SetupRecommendation, TriLevel } from './types';
import { getCapabilitiesForCar, normalize as normalizeCar, parameterToToken, sortByPriority } from './setupCapabilities';
import { isInvalidForCar } from './feedbackRegistry';

export class SetupAdvisor {

    public async analyzeSetup(context: SessionContext): Promise<{
        recommendations: SetupRecommendation[];
        priority: string;
        reasoning: string;
    }> {
        const recommendations: SetupRecommendation[] = [];
        let priority = "Balance and stability";
        let reasoning = "Analyzing setup for optimal performance";

        if (context.problem) {
            const problemAnalysis = this.analyzeProblem(context.problem);
            recommendations.push(...problemAnalysis.recommendations);
            priority = problemAnalysis.priority;
            reasoning = problemAnalysis.reasoning;
        }

        const carConstraints = this.applyCarConstraints(context.car, recommendations);
        const sortedRecommendations = sortByPriority(carConstraints);

        return {
            recommendations: sortedRecommendations,
            priority,
            reasoning
        };
    }

    private analyzeProblem(problem: string): { recommendations: SetupRecommendation[]; priority: string; reasoning: string } {
        const p = problem.toLowerCase();

        // Quick rule-based lookups (can be expanded)
        if (p.includes('understeer')) {
            return {
                recommendations: [
                    { parameter: 'Front Anti-Roll Bar', currentValue: 'Current', newValue: 'Soften by 1-2 clicks', reason: 'Reduces front weight transfer, increasing front grip on turn-in', confidence: 'High', category: 'Geometry' },
                    { parameter: 'Front Springs', currentValue: 'Current', newValue: 'Soften by 5-10%', reason: 'Increases mechanical grip at the front', confidence: 'Medium', category: 'Springs' }
                ],
                priority: 'Reducing Understeer',
                reasoning: 'Focusing on improving front-end bite and rotation.'
            };
        }

        if (p.includes('oversteer')) {
            return {
                recommendations: [
                    { parameter: 'Rear Anti-Roll Bar', currentValue: 'Current', newValue: 'Soften by 1-2 clicks', reason: 'Increases rear mechanical grip under cornering', confidence: 'High', category: 'Geometry' },
                    { parameter: 'Rear Wing', currentValue: 'Current', newValue: 'Increase by 1-2 degrees', reason: 'Adds high-speed stability and rear downforce', confidence: 'Medium', category: 'Aero' }
                ],
                priority: 'Reducing Oversteer',
                reasoning: 'Prioritizing rear-end stability and predictability.'
            };
        }

        return {
            recommendations: [],
            priority: 'Baseline Check',
            reasoning: 'No specific critical symptoms detected. Maintain current baseline.'
        };
    }

    private applyCarConstraints(car: string, recommendations: SetupRecommendation[]): SetupRecommendation[] {
        const carKey = normalizeCar(car);
        const caps = getCapabilitiesForCar(car);
        const editable = new Set(caps.editable.map(x => x.toLowerCase()));

        return recommendations.filter(rec => {
            const token = parameterToToken(rec.parameter).toLowerCase();
            return editable.has(token) && !isInvalidForCar(carKey, token);
        });
    }
}

export const setupAdvisor = new SetupAdvisor();
