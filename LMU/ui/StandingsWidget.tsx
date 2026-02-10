// widgets/lmu/StandingsWidget.tsx
// Minimal placeholder implementation to satisfy example imports.
// Replace with real standings rendering logic when available.

import React from 'react';
import { FocusableWidget } from '../../components/FocusableWidget';

export const StandingsWidget: React.FC = () => {
  return (
    <FocusableWidget title="STANDINGS" toggleKey="s" info="Demo">
      {() => (
        <div className="p-3 text-xs text-text-secondary">
          <div className="font-semibold mb-2">Standings (placeholder)</div>
          <ul className="space-y-1">
            {Array.from({ length: 5 }).map((_, i) => (
              <li key={i} className="flex justify-between">
                <span>P{i + 1}</span>
                <span>Driver {i + 1}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </FocusableWidget>
  );
};

export default StandingsWidget;
