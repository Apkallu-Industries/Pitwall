import { useState, useEffect, useRef } from 'react';
import { GrowthMilestone } from '../types';

const NOTIFICATION_DURATION = 8000; // 8 seconds

export const useRealtimeMilestones = (allMilestones: GrowthMilestone[]) => {
  const [activeNotifications, setActiveNotifications] = useState<GrowthMilestone[]>([]);
  const [newMilestones, setNewMilestones] = useState<GrowthMilestone[]>([]);
  const notifiedIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const justFoundMilestones = allMilestones.filter(m => !notifiedIdsRef.current.has(m.id));

    if (justFoundMilestones.length > 0) {
      setNewMilestones(justFoundMilestones);
      setActiveNotifications(prev => [...prev, ...justFoundMilestones]);

      justFoundMilestones.forEach(milestone => {
        notifiedIdsRef.current.add(milestone.id);

        setTimeout(() => {
          setActiveNotifications(prev => prev.filter(n => n.id !== milestone.id));
        }, NOTIFICATION_DURATION);
      });
    } else {
        // If no new milestones were found after a check, clear the new milestones array.
        if (newMilestones.length > 0) {
            setNewMilestones([]);
        }
    }
  }, [allMilestones, newMilestones.length]);

  return { activeNotifications, newMilestones };
};
