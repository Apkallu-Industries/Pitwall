// src/pages/TelemetryTest.jsx
// Test page for telemetry visualization components
// Full MoTeC-style telemetry workstation

import React, { useMemo, useState } from 'react';
import { TimeSeriesChart, GGDiagram, TireHeatmap, DriverInputPanel } from '@core/components/telemetry';
import { Button } from '@core/components/ui/button';
import { Zap } from 'lucide-react';
import { toast } from 'sonner';

export default function TelemetryTest() {
  const adapterOptions = useMemo(() => ([
    { id: 'PMR', label: 'PMR (Project Motorsport Racing)' },
    { id: 'SimHubRelay', label: 'SimHub Relay (generic UDP->WS)' },
    { id: 'ACC', label: 'ACC' },
    { id: 'IRacing', label: 'iRacing (deep adapter)' },
  ]), []);

  const [selectedAdapter, setSelectedAdapter] = useState(adapterOptions[0].id);

  const handleStartTelemetry = async () => {
    try {
      const result = await window.electronAPI.adapters.start(selectedAdapter);
      if (result.success) {
        toast.success(`Telemetry adapter started: ${selectedAdapter}`);
      } else {
        toast.error(`Failed to start telemetry adapter (${selectedAdapter})`);
      }
    } catch (err) {
      toast.error(`Error starting telemetry: ${err.message}`);
    }
  };

  return (
    <div className="p-6 bg-white/5 min-h-screen">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-2">
          <h1 className="text-3xl font-bold text-white">
            Live Telemetry Workstation
          </h1>
          <div className="flex items-center gap-3">
            <select
              value={selectedAdapter}
              onChange={(e) => setSelectedAdapter(e.target.value)}
              className="bg-white/10 border border-white/15 text-white rounded px-3 py-2 text-sm focus:outline-none focus:ring focus:ring-emerald-500/50"
            >
              {adapterOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>{opt.label}</option>
              ))}
            </select>
            <Button
              onClick={handleStartTelemetry}
              className="bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 border border-emerald-500/30"
            >
              <Zap className="w-4 h-4 mr-2" />
              START TELEMETRY
            </Button>
          </div>
        </div>
        <p className="text-white/70 mb-6">
          Real-time MoTeC-style telemetry visualization - 4 instruments. Select an adapter (PMR recommended if you have Project Motorsport running; SimHub Relay works for generic UDP relays).
        </p>

        {/* Top row - Time series (full width) */}
        <div className="mb-6 bg-white/10 rounded-lg p-6 border border-white/15">
          <TimeSeriesChart width={1100} height={300} />
        </div>

        {/* Bottom row - 3 columns */}
        <div className="grid grid-cols-3 gap-6">
          {/* Left - G-G Diagram */}
          <div className="bg-white/10 rounded-lg p-6 border border-white/15">
            <GGDiagram width={300} height={300} />
          </div>

          {/* Center - Tire Heatmap */}
          <div className="bg-white/10 rounded-lg p-6 border border-white/15">
            <TireHeatmap width={280} height={280} />
          </div>

          {/* Right - Driver Input Panel */}
          <div className="bg-white/10 rounded-lg p-6 border border-white/15">
            <DriverInputPanel width={300} />
          </div>
        </div>

        {/* Instructions */}
        <div className="mt-6 bg-white/10 rounded-lg p-4 border border-white/15">
          <h2 className="text-lg font-semibold text-white mb-2">Instructions</h2>
          <ul className="text-white/90 space-y-1 text-sm">
            <li>• Start SimHub Relay and begin driving</li>
            <li>• All 4 instruments update in real-time at ~30 FPS</li>
            <li>• Time series: Last 20 seconds of speed/throttle/brake</li>
            <li>• G-G diagram: Traction circle (last 1000 samples)</li>
            <li>• Tire temps: Live thermal analysis with color coding</li>
            <li>• Input rates: Application/release rate analysis</li>
          </ul>
        </div>

        {/* Instrument Guide */}
        <div className="mt-4 grid grid-cols-2 gap-4">
          <div className="bg-white/10 rounded-lg p-4 border border-white/15">
            <h2 className="text-lg font-semibold text-white mb-2">Time Series & G-G</h2>
            <div className="text-sm text-white/90 space-y-1">
              <div>• <span className="text-cyan-400">Cyan</span> = Speed (km/h)</div>
              <div>• <span className="text-green-400">Green</span> = Throttle (%)</div>
              <div>• <span className="text-red-400">Red</span> = Brake (%)</div>
              <div>• G-G symmetry = chassis balance</div>
            </div>
          </div>

          <div className="bg-white/10 rounded-lg p-4 border border-white/15">
            <h2 className="text-lg font-semibold text-white mb-2">Tires & Input Rates</h2>
            <div className="text-sm text-white/90 space-y-1">
              <div>• <span className="text-blue-400">Blue</span> = Cold tires</div>
              <div>• <span className="text-green-400">Green</span> = Optimal temp</div>
              <div>• <span className="text-red-400">Red</span> = Overheating</div>
              <div>• Input rates show application speed</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
