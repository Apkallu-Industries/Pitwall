import { useState, useEffect } from 'react';

export const useAchievements = (apiUrl: string) => {
    const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchCompleted = async () => {
            setIsLoading(true);
            try {
                const response = await fetch(`${apiUrl}/api/milestones/completed`);
                if (response.ok) {
                    const ids: string[] = await response.json();
                    setCompletedIds(new Set(ids));
                } else {
                    console.error("Failed to fetch completed milestones: ", response.statusText);
                }
            } catch (e) {
                console.error("Failed to fetch completed milestones:", e);
            } finally {
                setIsLoading(false);
            }
        };
        fetchCompleted();
    }, [apiUrl]);

    // In a real implementation, you might have functions here to check and update achievements.
    // For now, we assume the backend handles all logic and this hook just fetches the results.
    // The variable is named completedLogicIds for compatibility with existing components.
    return { completedLogicIds: completedIds, isLoading };
};
