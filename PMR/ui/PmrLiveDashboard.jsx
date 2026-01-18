// PMR/ui/PmrLiveDashboard.jsx
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Gauge,
  Thermometer,
  Activity,
  Timer,
  Fuel,
  Brain
} from 'lucide-react';

export default function PmrLiveDashboard({ data, onAnalyze }) {
  if (!data || !data.sample) {
    console.log('[PmrLiveDashboard] ⚠️ No data received');
    return null;
  }

  const { sample, profile } = data;
  console.log('[PmrLiveDashboard] ✅ Rendering with data:', {
    speed: sample.speed,
    rpm: sample.rpm,
    hasProfile: !!profile,
    carModel: sample.driver?.carModel
  });

  const formatLapTime = (ms) => {
    if (!ms || ms <= 0) return '--:--.---';
    const minutes = Math.floor(ms / 60000);
    const seconds = Math.floor((ms % 60000) / 1000);
    const millis = ms % 1000;
    return `${minutes}:${seconds.toString().padStart(2, '0')}.${millis.toString().padStart(3, '0')}`;
  };

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-500">
      {/* PMR bespoke header */}
      <div className="flex items-center justify-between bg-amber-500/10 border border-amber-500/20 rounded-lg p-3">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-amber-500/20 rounded-lg">
            <Activity className="w-5 h-5 text-amber-500" />
          </div>
          <div>
            <h3 className="text-white font-bold leading-none">PMR LIVE SESSION</h3>
            <p className="text-amber-500/60 text-xs mt-1 font-mono uppercase">
              {sample.driver?.carModel || 'Resolving Car...'} • {sample.session?.track || 'Resolving Track...'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {onAnalyze && (
            <Button
              size="sm"
              variant="outline"
              className="bg-amber-500/10 border-amber-500/30 text-amber-500 hover:bg-amber-500/20"
              onClick={() => {
                onAnalyze({
                  game: 'pmr',
                  track_name: sample.session?.track || 'Unknown Track',
                  car_name: sample.driver?.carModel || 'Unknown Car',
                  session_type: sample.session?.type || 'Practice',
                  weather_condition: 'dry', // Can be enriched from telemetry
                  current_setup: {}, // Will be enriched by backend context
                  handling_issues: []
                }, 'setup');
              }}
            >
              <Brain className="w-3 h-3 mr-2" />
              Technical Analysis
            </Button>
          )}
          <Badge className="bg-amber-500 text-black font-bold border-none">
            SOVEREIGN MODE
          </Badge>
        </div>
      </div>

      {/* Main Gauges */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-zinc-900/50 border-zinc-800 backdrop-blur">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-white/60 flex items-center gap-2">
              <Gauge className="w-4 h-4 text-amber-500" />
              SPEED
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-black text-white font-mono">
              {Math.round(sample.speed || 0)}
              <span className="text-sm text-white/40 ml-1">KM/H</span>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-zinc-900/50 border-zinc-800 backdrop-blur">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-white/60 flex items-center gap-2">
              <Activity className="w-4 h-4 text-amber-500" />
              RPM
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-black text-amber-500 font-mono">
              {Math.round(sample.rpm || 0)}
            </div>
            <div className="w-full h-1 bg-zinc-800 mt-2 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-500 transition-all duration-100"
                style={{ width: `${Math.min((sample.rpm / 9000) * 100, 100)}%` }}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-zinc-900/50 border-zinc-800 backdrop-blur">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-white/60 flex items-center gap-2">
              <Timer className="w-4 h-4 text-amber-500" />
              LAP TIME
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-white font-mono">
              {formatLapTime(sample.lap?.currentLapTime)}
            </div>
            <div className="text-xs text-white/40 mt-1">BEST: {formatLapTime(sample.lap?.bestLapTime)}</div>
          </CardContent>
        </Card>

        <Card className="bg-zinc-900/50 border-zinc-800 backdrop-blur">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-white/60 flex items-center gap-2">
              <Fuel className="w-4 h-4 text-amber-500" />
              FUEL
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-white font-mono">
              {(sample.fuelLevel || 0).toFixed(1)}
              <span className="text-sm text-white/40 ml-1">L</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tires Panel (PMR Specific Layout) */}
      <Card className="bg-zinc-900/50 border-zinc-800 backdrop-blur overflow-hidden">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-zinc-800">
          {['LF', 'RF', 'LR', 'RR'].map((pos) => {
            const tire = sample.tireTemps?.[pos];
            return (
              <div key={pos} className="p-4 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-white/40">{pos}</span>
                  <Thermometer className={`w-3 h-3 ${tire?.temperature > 90 ? 'text-rose-500' : 'text-emerald-500'}`} />
                </div>
                <div className="text-2xl font-black text-white font-mono">
                  {Math.round(tire?.temperature || 0)}°C
                </div>
                <div className="text-xs text-white/60">
                  {tire?.pressure?.toFixed(1)} PSI
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
