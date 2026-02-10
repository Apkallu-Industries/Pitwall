// widgets/lmu/LMUGearWidget.tsx
import React, { useState, useEffect } from 'react';
import { useLMUWebSocket } from '../../hooks/useLMUWebSocket';

export const LMUGearWidget: React.FC = () => {
  const { telemetry, isConnected } = useLMUWebSocket();
  const [gear, setGear] = useState(0);

  useEffect(() => {
    if (isConnected && telemetry?.summary) {
      // Gear will be 0 until UDP plugin sends data
      setGear(telemetry.summary.Gear || 0);
    }
  }, [isConnected, telemetry]);

  const getGearDisplay = () => {
    if (gear === -1) return 'R';
    if (gear === 0) return 'N';
    return gear.toString();
  };

  const getGearColor = () => {
    if (gear === -1) return 'text-purple-400'; // Reverse
    if (gear === 0) return 'text-gray-400';    // Neutral
    return 'text-accent-primary';              // Forward gears
  };

  return (
    <div className="h-full bg-surface-2 rounded-lg border border-border-color p-4 flex flex-col items-center justify-center">
      {/* Connection status */}
      <div className="absolute top-2 right-2">
        <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'} animate-pulse`}></div>
      </div>

      {/* Gear display */}
      <div className="text-center">
        <div className="text-sm text-text-secondary font-semibold mb-2">
          GEAR
        </div>
        <div className={`text-9xl font-bold font-orbitron ${getGearColor()} transition-colors duration-100`}>
          {getGearDisplay()}
        </div>
      </div>

      {/* Gear indicator dots */}
      <div className="flex gap-2 mt-6">
        {[-1, 0, 1, 2, 3, 4, 5, 6].map((g) => (
          <div
            key={g}
            className={`w-2 h-2 rounded-full transition-colors ${
              gear === g ? 'bg-accent-primary' : 'bg-surface-3'
            }`}
            title={g === -1 ? 'R' : g === 0 ? 'N' : g.toString()}
          />
        ))}
      </div>

      {!isConnected && (
        <div className="absolute inset-0 bg-black/50 flex items-center justify-center rounded-lg">
          <span className="text-text-secondary text-sm">Waiting for LMU...</span>
        </div>
      )}
    </div>
  );
};

export default LMUGearWidget;
