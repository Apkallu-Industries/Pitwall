import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { Separator } from "@core/components/ui/separator";
import {
  Zap,
  Thermometer,
  Activity,
  Gauge,
  Cpu,
  Droplet,
  Disc,
  MoveUp
} from 'lucide-react';

export default function LiveMetricsTable({ data, className = "" }) {
  if (!data) return null;

  const vehicle = data.vehicle || {};
  const engine = data.engine || {};
  const tires = data.tires || {};
  const hybrid = data.hybrid || {};
  const suspension = data.suspension || {};
  const fuel = data.fuel || {};
  const setup = data.setup || {};

  const MetricRow = ({ label, value, unit, icon: Icon, color = "text-white" }) => (
    <div className="flex items-center justify-between py-1.5 border-b border-white/10/50 last:border-0">
      <div className="flex items-center gap-2">
        {Icon && <Icon className="w-3.5 h-3.5 text-white/60" />}
        <span className="text-xs text-white/80">{label}</span>
      </div>
      <div className="flex items-center gap-1">
        <span className={`text-xs font-mono font-medium ${color}`}>{value ?? '--'}</span>
        {unit && <span className="text-[10px] text-white/40 font-medium">{unit}</span>}
      </div>
    </div>
  );

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Hybrid System */}
      {hybrid.isHybrid && (
        <Card className="bg-white/5/30 border-white/10/50 overflow-hidden">
          <CardHeader className="py-2 px-3 bg-emerald-500/10 border-b border-emerald-500/20">
            <CardTitle className="text-[10px] uppercase tracking-wider text-emerald-400 font-bold flex items-center gap-2">
              <Zap className="w-3 h-3" /> Hybrid System (MGU)
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-2">
            <MetricRow label="Battery SOC" value={hybrid.batteryPct?.toFixed(1)} unit="%" color="text-emerald-400" />
            <MetricRow label="Motor RPM" value={hybrid.motorRpm?.toFixed(0)} />
            <MetricRow label="Energy Flow" value={hybrid.useRate?.toFixed(2)} unit="kW" />
          </CardContent>
        </Card>
      )}

      {/* Engine & Power */}
      <Card className="bg-white/5/30 border-white/10/50 overflow-hidden">
        <CardHeader className="py-2 px-3 bg-white/10/30 border-b border-white/10/50">
          <CardTitle className="text-[10px] uppercase tracking-wider text-white/60 font-bold flex items-center gap-2">
            <Activity className="w-3 h-3" /> Engine & Thermal
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3 pt-2">
           <MetricRow label="Turbo Boost" value={engine.turboBoost?.toFixed(2)} unit="bar" color="text-cyan-400" />
           <MetricRow label="Turbo RPM" value={engine.turboRPM?.toFixed(0)} />
           <MetricRow label="Oil Temp" value={engine.oilTemp?.toFixed(1)} unit="°C" />
           <MetricRow label="Oil Pressure" value={engine.oilPressure?.toFixed(1)} unit="bar" />
           <MetricRow label="Coolant" value={engine.coolantTemp?.toFixed(1)} unit="°C" />
           <MetricRow label="Exhaust" value={engine.exhaustTemp?.toFixed(0)} unit="°C" />
        </CardContent>
      </Card>

      {/* Suspension Dynamics */}
      {suspension && suspension.loads && (
        <Card className="bg-white/5/30 border-white/10/50 overflow-hidden">
          <CardHeader className="py-2 px-3 bg-amber-500/10 border-b border-amber-500/20">
            <CardTitle className="text-[10px] uppercase tracking-wider text-amber-500 font-bold flex items-center gap-2">
              <MoveUp className="w-3 h-3" /> Suspension & Loads
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-2">
             <div className="grid grid-cols-2 gap-x-4">
                <MetricRow label="FL Load" value={suspension.loads[0]?.toFixed(0)} unit="kg" />
                <MetricRow label="FR Load" value={suspension.loads[1]?.toFixed(0)} unit="kg" />
                <MetricRow label="RL Load" value={suspension.loads[2]?.toFixed(0)} unit="kg" />
                <MetricRow label="RR Load" value={suspension.loads[3]?.toFixed(0)} unit="kg" />
             </div>
             <MetricRow label="Load Bias (F)" value={(suspension.loadBias * 100)?.toFixed(1)} unit="%" />
          </CardContent>
        </Card>
      )}

      {/* Wheel Physics (Detailed) */}
      <Card className="bg-white/5/30 border-white/10/50 overflow-hidden">
        <CardHeader className="py-2 px-3 bg-white/10/30 border-b border-white/10/50">
          <CardTitle className="text-[10px] uppercase tracking-wider text-white/60 font-bold flex items-center gap-2">
            <Disc className="w-3 h-3" /> Wheel Dynamics
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3 pt-2 space-y-3">
          {['frontLeft', 'frontRight', 'rearLeft', 'rearRight'].map(wheel => (
            <div key={wheel} className="space-y-1">
              <p className="text-[9px] font-bold text-white/40 uppercase border-b border-white/10/30 pb-0.5">{wheel}</p>
              <div className="grid grid-cols-2 gap-x-3">
                <MetricRow label="Slip Ratio" value={tires[wheel]?.slipRatio?.toFixed(3)} color="text-white" />
                <MetricRow label="Slip Angle" value={tires[wheel]?.slipAngle?.toFixed(2)} unit="°" />
                <MetricRow label="Brake Temp" value={tires[wheel]?.brakeTemp?.toFixed(0)} unit="°C" color="text-orange-400" />
                <MetricRow label="Damper Vel" value={tires[wheel]?.damperVelocity?.toFixed(2)} unit="m/s" />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Systems & Setup */}
      {setup && (
        <Card className="bg-white/5/30 border-white/10/50 overflow-hidden">
          <CardHeader className="py-2 px-3 bg-white/10/30 border-b border-white/10/50">
            <CardTitle className="text-[10px] uppercase tracking-wider text-white/60 font-bold flex items-center gap-2">
              <Gauge className="w-3 h-3" /> Systems & Calibration
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-2">
             <MetricRow label="Brake Bias" value={setup.brakeBias?.toFixed(1)} unit="%" />
             <MetricRow label="ABS Level" value={setup.absLevel} color="text-amber-400" />
             <MetricRow label="TC Level" value={setup.tcsLevel} color="text-amber-400" />
             <MetricRow label="Front ARB" value={setup.frontARB?.toFixed(0)} unit="N/m" />
             <MetricRow label="Rear ARB" value={setup.rearARB?.toFixed(0)} unit="N/m" />
          </CardContent>
        </Card>
      )}

      {/* Fuel Summary */}
      <Card className="bg-black/40 border-white/10/60 overflow-hidden">
        <CardContent className="p-3">
           <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                 <div className="p-2 rounded bg-white/5 border border-white/10">
                    <Droplet className="w-4 h-4 text-blue-400" />
                 </div>
                 <div>
                    <div className="text-[10px] text-white/60 uppercase font-bold">Remaining Fuel</div>
                    <div className="text-lg font-mono font-bold text-white">
                       {fuel.current?.toFixed(2)} <span className="text-xs text-white/60">L</span>
                    </div>
                 </div>
              </div>
              <div className="text-right text-[10px] text-white/60">
                 CAP: {fuel.capacity?.toFixed(0)}L
              </div>
           </div>
        </CardContent>
      </Card>
    </div>
  );
}
