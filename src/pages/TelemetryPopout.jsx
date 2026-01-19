import React from 'react';
import TelemetryMonitor from '@core/components/telemetry/TelemetryMonitor';

export default function TelemetryPopout() {
  return (
    <div className="w-screen h-screen bg-black text-white overflow-hidden">
      <TelemetryMonitor fullScreen={true} />
    </div>
  );
}
