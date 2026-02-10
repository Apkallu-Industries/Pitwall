import { useState, useEffect, useRef } from 'react';
import { CoachingTip } from '../types';

const TIP_DISPLAY_DURATION = 8000; // 8 seconds

export const useCoachingOverlay = (coachingHistory: CoachingTip[]) => {
  const [activeTips, setActiveTips] = useState<CoachingTip[]>([]);
  const processedTipsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    // Find tips in the history that haven't been processed for display yet
    const newTips = coachingHistory.filter(tip => !processedTipsRef.current.has(tip.id));

    if (newTips.length > 0) {
      // Add new tips to the active display
      setActiveTips(prev => [...prev, ...newTips]);
      
      newTips.forEach(tip => {
        // Mark this tip as processed
        processedTipsRef.current.add(tip.id);
        
        // Set a timer to remove it from the active display after the duration
        setTimeout(() => {
          setActiveTips(prev => prev.filter(t => t.id !== tip.id));
        }, TIP_DISPLAY_DURATION);
      });
    }
  }, [coachingHistory]);

  return { activeTips };
};