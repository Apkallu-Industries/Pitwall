// widgets/lmu/TimingWidget.tsx
// Minimal placeholder implementation to satisfy example imports.
// Replace with real timing logic when available.

import React from 'react';
import { FocusableWidget } from '../../components/FocusableWidget';

export const TimingWidget: React.FC = () => {
  const now = new Date();
  return (
    <FocusableWidget title="TIMING" toggleKey="t" info="Demo">
      {() => (
        <div className="p-3 text-xs text-text-secondary">
          <div className="font-semibold mb-2">Timing (placeholder)</div>
          <div>Local Time: {now.toLocaleTimeString()}</div>
          <div>Lap: --</div>
          <div>Gap: --</div>
        </div>
      )}
    </FocusableWidget>
  );
};

export default TimingWidget;
