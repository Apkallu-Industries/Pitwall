
import { useState, useCallback } from 'react';
import { CoachingTip } from '../types';

export const useCoachingHistory = () => {
    const [coachingHistory, setCoachingHistory] = useState<CoachingTip[]>([]);
    
    // In a real app, this might load from localStorage or an API on init
    
    const addCoachingTip = useCallback((tip: Omit<CoachingTip, 'id' | 'timestamp'>) => {
        const newTip: CoachingTip = {
            ...tip,
            id: `${Date.now()}-${tip.triggerId}`,
            timestamp: Date.now(),
        };
        setCoachingHistory(prev => [newTip, ...prev].slice(0, 100)); // Keep last 100 tips
    }, []);

    const clearCoachingHistory = useCallback(() => {
        setCoachingHistory([]);
    }, []);

    return { coachingHistory, addCoachingTip, clearCoachingHistory };
};
