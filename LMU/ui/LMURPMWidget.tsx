// widgets/lmu/LMURPMWidget.tsx
import React, { useState, useEffect } from 'react';
import { useLMUWebSocket } from '../../hooks/useLMUWebSocket';

export const LMURPMWidget: React.FC = () => {
  const { telemetry, isConnected } = useLMUWebSocket();
  const [rpm, setRpm] = useState(0);
  const [maxRpm] = useState(8000); // Default max RPM, could be dynamic

  useEffect(() => {
    if (isConnected && telemetry?.summary) {
      // RPM will be 0 until UDP plugin sends data
      setRpm(Math.round(telemetry.summary.RPM || 0));
    }
  }, [isConnected, telemetry]);

  const rpmPercentage = Math.min((rpm / maxRpm) * 100, 100);
  const isRevLimiter = rpmPercentage > 95;

  return (
    <div className="h-full bg-surface-2 rounded-lg border border-border-color p-4 flex flex-col items-center justify-center">
      {/* Connection status */}
      <div className="absolute top-2 right-2">
        <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'} animate-pulse`}></div>
      </div>

      {/* RPM display */}
      <div className="text-center">
        <div className={`text-6xl font-bold font-orbitron mb-2 transition-colors ${
          isRevLimiter ? 'text-red-500 animate-pulse' : 'text-accent-primary'
        }`}>
          {rpm.toLocaleString()}
        </div>
        <div className="text-lg text-text-secondary font-semibold">
          RPM
        </div>
      </div>

      {/* Tachometer arc */}
      <div className="w-full mt-4">
        <div className="relative h-4 bg-surface-3 rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-100 ${
              rpmPercentage > 90 ? 'bg-red-500' :
              rpmPercentage > 75 ? 'bg-yellow-500' :
              'bg-green-500'
            }`}
            style={{ width: `${rpmPercentage}%` }}
          />
        </div>
        <div className="flex justify-between text-xs text-text-tertiary mt-1">
          <span>0</span>
          <span>{(maxRpm / 2).toLocaleString()}</span>
          <span>{maxRpm.toLocaleString()}</span>
        </div>
      </div>

      {!isConnected && (
        <div className="absolute inset-0 bg-black/50 flex items-center justify-center rounded-lg">
          <span className="text-text-secondary text-sm">Waiting for LMU...</span>
        </div>
      )}
    </div>
  );
};

export default LMURPMWidget;
