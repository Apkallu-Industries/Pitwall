// iRacing/ui/IRacingLiveDashboard.jsx
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import {
  Gauge,
  Activity,
  Timer,
  Fuel,
  ChevronRight
} from 'lucide-react';
import { OFFSETS } from './WidgetOffsets';

/**
 * IRacingLiveDashboard – The primary live telemetry view for iRacing sessions.
 * Accents: Blue/Cyan (iRacing corporate style)
 * Sacred Stream Compliant: Uses flat frame.{offset} access
 */
export default function IRacingLiveDashboard({ frame, session }) {
  if (!frame) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-zinc-500 border border-dashed border-zinc-800 rounded-xl">
        <Activity className="w-12 h-12 mb-4 opacity-20" />
        <p className="font-medium">Waiting for iRacing telemetry...</p>
      </div>
    );
  }

  // Sacred Stream: Flat access only
  // Sacred Stream: Sovereign Offset Access
  // 🏷️ Pinned to Golden Seal Registry via WidgetOffsets
  const speed = frame[OFFSETS.speed] || 0;
  const rpm = frame[OFFSETS.rpm] || 0;
  const lapDistPct = frame[OFFSETS.lapDistPct] || 0;
  const currentLapTime = frame[OFFSETS.currentLapTime] || 0;
  const fuelLevel = frame[OFFSETS.fuelLevel] || 0;

  // Session data comes from session prop
  const carName = session?.carName || 'Resolving Car...';
  const trackName = session?.trackName || 'Resolving Track...';

  const formatLapTime = (ms) => {
    if (!ms || ms <= 0) return '--:--.---';
    const minutes = Math.floor(ms / 60000);
    const seconds = Math.floor((ms % 60000) / 1000);
    const millis = ms % 1000;
    return `${minutes}:${seconds.toString().padStart(2, '0')}.${millis.toString().padStart(3, '0')}`;
  };

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-500">
      {/* iRacing Header */}
      <div className="flex items-center justify-between bg-blue-600/10 border border-blue-600/20 rounded-lg p-3">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-600/20 rounded-lg">
            <Activity className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <h3 className="text-white font-bold leading-none">iRACING LIVE SESSION</h3>
            <p className="text-blue-400/60 text-xs mt-1 font-mono uppercase">
              {carName} • {trackName}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge className="bg-blue-600 text-white font-bold border-none hover:bg-blue-500 transition-colors cursor-default">
            SOVEREIGN COMPLIANT
          </Badge>
        </div>
      </div>

      {/* Primary Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-zinc-950/40 border-zinc-800/50 backdrop-blur shadow-xl">
          <CardHeader className="pb-1">
            <CardTitle className="text-[10px] font-bold text-zinc-500 uppercase flex items-center gap-2">
              <Gauge className="w-3 h-3 text-blue-400" />
              VEHICLE SPEED
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-black text-white font-mono tracking-tighter transition-all duration-300">
              {Math.round(speed)}
              <span className="text-xs text-zinc-500 ml-1 font-normal uppercase">km/h</span>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-zinc-950/40 border-zinc-800/50 backdrop-blur shadow-xl">
          <CardHeader className="pb-1">
            <CardTitle className="text-[10px] font-bold text-zinc-500 uppercase flex items-center gap-2">
              <Activity className="w-3 h-3 text-blue-400" />
              ENGINE RPM
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-black text-blue-400 font-mono tracking-tighter transition-all duration-300">
              {Math.round(rpm)}
            </div>
            <div className="w-full h-1 bg-zinc-800/50 mt-2 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-500 transition-all duration-100 shadow-[0_0_8px_rgba(59,130,246,0.5)]"
                style={{ width: `${Math.min((rpm / 9000) * 100, 100)}%` }}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-zinc-950/40 border-zinc-800/50 backdrop-blur shadow-xl">
          <CardHeader className="pb-1">
            <CardTitle className="text-[10px] font-bold text-zinc-500 uppercase flex items-center gap-2">
              <Timer className="w-3 h-3 text-blue-400" />
              SESSION TIMER
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-white font-mono tracking-tighter">
              {formatLapTime(currentLapTime)}
            </div>
            <div className="flex items-center gap-1 mt-1">
              <ChevronRight className="w-3 h-3 text-blue-500" />
              <span className="text-[10px] text-zinc-500 font-bold uppercase">LAP {lapDistPct.toFixed(1)}%</span>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-zinc-950/40 border-zinc-800/50 backdrop-blur shadow-xl">
          <CardHeader className="pb-1">
            <CardTitle className="text-[10px] font-bold text-zinc-500 uppercase flex items-center gap-2">
              <Fuel className="w-3 h-3 text-blue-400" />
              FUEL STATUS
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-white font-mono tracking-tighter">
              {fuelLevel.toFixed(1)}
              <span className="text-xs text-zinc-500 ml-1 font-normal uppercase">L</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Grid Layout for Modular Widgets could go here */}
    </div>
  );
}
