

import { useState, useEffect, useRef } from 'react';
import { SectorNotification } from '../types';
import { nordschleifeMilestones } from '../data/nordschleifeMilestones';

const NOTIFICATION_DURATION = 6000; // 6 seconds

export const useSectorNotifications = (completedSectorIds: Set<string>) => {
  // FIX: Renamed state variable to match what is returned by the hook.
  const [activeSectorNotifications, setActiveSectorNotifications] = useState<SectorNotification[]>([]);
  const notifiedIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const newSectorIds = Array.from(completedSectorIds).filter(id => !notifiedIdsRef.current.has(id));

    if (newSectorIds.length > 0) {
      const newNotifications: SectorNotification[] = [];
      newSectorIds.forEach(sectorId => {
        const milestone = nordschleifeMilestones.find(m => m.id === sectorId);
        if (milestone) {
          newNotifications.push({
            id: milestone.id,
            title: milestone.name,
            message: milestone.emotionalCue,
            icon: 'map-pin',
          });
        }
      });
      
      setActiveSectorNotifications(prev => [...prev, ...newNotifications]);

      newSectorIds.forEach(sectorId => {
        notifiedIdsRef.current.add(sectorId);

        setTimeout(() => {
          setActiveSectorNotifications(prev => prev.filter(n => n.id !== sectorId));
        }, NOTIFICATION_DURATION);
      });
    }
  }, [completedSectorIds]);

  return { activeSectorNotifications };
};