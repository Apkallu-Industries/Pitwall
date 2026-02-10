

import { useMemo } from 'react';
import { SessionSummary, GrowthMilestone, DriverSkill } from '../types';
// FIX: The service exports 'logicMilestones', but this hook expects 'milestoneDefinitions'. Use an alias.
import { logicMilestones as milestoneDefinitions } from '../services/milestoneService';

export const useGrowthMilestones = (summaries: SessionSummary[], driverSkill: DriverSkill): GrowthMilestone[] => {
    return useMemo(() => {
        const achievedMilestones: GrowthMilestone[] = [];

        // Sort summaries by date to find the *first* time a milestone was achieved
        const sortedSummaries = [...summaries].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

        milestoneDefinitions.forEach(definition => {
            // Find the first summary in the sorted list that achieves this milestone
            let firstAchievedSummary: SessionSummary | null = null;
            for (let i = 0; i < sortedSummaries.length; i++) {
                // Pass all summaries *up to this point* to the check function
                const historicalSummaries = sortedSummaries.slice(0, i + 1);
                if (definition.check(historicalSummaries)) {
                    firstAchievedSummary = sortedSummaries[i];
                    break; // Found the first time, stop searching
                }
            }

            if (firstAchievedSummary) {
                // A simple icon logic based on keywords
                let icon: 'trophy' | 'sparkles' | 'chart' = 'trophy';
                const lowerTitle = definition.title.toLowerCase();

                if (lowerTitle.includes('score') || lowerTitle.includes('consistency') || lowerTitle.includes('tactician')) {
                    icon = 'chart';
                } else if (lowerTitle.includes('breakthrough') || lowerTitle.includes('streak') || lowerTitle.includes('smooth') || lowerTitle.includes('phoenix')) {
                    icon = 'sparkles';
                }

                achievedMilestones.push({
                    id: definition.id, // Use the definition ID for uniqueness
                    sessionId: firstAchievedSummary.id,
                    date: firstAchievedSummary.date,
                    title: definition.title,
                    description: definition.description,
                    icon: icon,
                });
            }
        });
        
        return achievedMilestones.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    }, [summaries]);
};