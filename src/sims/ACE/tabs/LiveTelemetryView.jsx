/**
 * LiveTelemetryView - MoTeC-inspired real-time telemetry display
 * 
 * Displays channel groups: Inputs, Dynamics, Suspension, Tyres
 * Inspired by AXIS_Workspace channel definitions for ACC.
 */

import React from 'react';
import { useTelemetrySession } from '@shared/hooks/useTelemetrySession';
import { Activity, Gauge, ThermometerSun, Zap } from 'lucide-react';
import { useAccTransformer } from '../components/AccDataTransformer';

export function LiveTelemetryView({ gameId = 'acc' }) {
    const { frame, session, state } = useTelemetrySession(gameId);

    // Transform raw telemetry frame into widget-ready props
    const transformed = useAccTransformer(frame);

    if (!state.isConnected) {
        return (
            <div className="flex flex-col items-center justify-center h-96 text-white/40">
                <Activity className="w-12 h-12 mb-4 animate-pulse" />
                <p className="text-sm uppercase tracking-widest">Awaiting Telemetry Stream...</p>
            </div>
        );
    }

    // Default to empty objects if transformer returns null (e.g. no data yet)
    const { carState = {}, signals = {}, tyres = {} } = transformed || {};

    // Channel display helper
    const Channel = ({ label, value, unit, color = 'cyan' }) => (
        <div className="flex items-center justify-between py-2 px-3 bg-white/5 rounded-lg">
            <span className="text-xs text-white/50 uppercase tracking-wider">{label}</span>
            <span className={`text-lg font-mono font-bold text-${color}-400`}>
                {typeof value === 'number' ? value.toFixed(1) : value}
                <span className="text-xs text-white/40 ml-1">{unit}</span>
            </span>
        </div>
    );

    // Tyre display helper
    const TyreChannel = ({ corner, data }) => (
        <div className="bg-white/5 rounded-lg p-3">
            <span className="text-[10px] text-white/50 uppercase tracking-widest">{corner}</span>
            <div className="mt-1 space-y-1">
                <div className="flex justify-between">
                    <span className="text-xs text-white/40">Temp</span>
                    <span className="text-sm font-mono text-orange-400">{Math.round(data?.temp || 0)}°C</span>
                </div>
                <div className="flex justify-between">
                    <span className="text-xs text-white/40">Press</span>
                    <span className="text-sm font-mono text-green-400">{(data?.pressure || 0).toFixed(1)}</span>
                </div>
            </div>
        </div>
    );

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 p-4">

            {/* Driver Inputs */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                <h3 className="text-white/50 font-bold uppercase tracking-widest text-xs mb-4 flex items-center gap-2">
                    <Activity className="w-4 h-4 text-green-400" /> Driver Inputs
                </h3>
                <div className="space-y-2">
                    <Channel label="Throttle" value={signals.throttle?.pedal || 0} unit="%" color="green" />
                    <Channel label="Brake" value={signals.brake?.pedal || 0} unit="%" color="red" />
                    <Channel label="Steering" value={carState.steeringAngle || 0} unit="°" color="blue" />
                    <Channel label="Gear" value={carState.gear === 0 ? 'N' : carState.gear === -1 ? 'R' : carState.gear} unit="" color="amber" />
                </div>
            </div>

            {/* Vehicle Dynamics */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                <h3 className="text-white/50 font-bold uppercase tracking-widest text-xs mb-4 flex items-center gap-2">
                    <Gauge className="w-4 h-4 text-amber-400" /> Vehicle Dynamics
                </h3>
                <div className="space-y-2">
                    <Channel label="Speed" value={carState.speedKph || 0} unit="km/h" color="amber" />
                    <Channel label="RPM" value={carState.rpm || 0} unit="" color="rose" />
                    <Channel label="G Lat" value={frame.raw?.gLat || 0} unit="G" color="purple" />
                    <Channel label="G Long" value={frame.raw?.gLong || 0} unit="G" color="purple" />
                </div>
            </div>

            {/* Tyres */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                <h3 className="text-white/50 font-bold uppercase tracking-widest text-xs mb-4 flex items-center gap-2">
                    <ThermometerSun className="w-4 h-4 text-orange-400" /> Tyres
                </h3>
                <div className="grid grid-cols-2 gap-3">
                    <TyreChannel corner="LF" data={tyres.LF} />
                    <TyreChannel corner="RF" data={tyres.RF} />
                    <TyreChannel corner="LR" data={tyres.LR} />
                    <TyreChannel corner="RR" data={tyres.RR} />
                </div>
            </div>

        </div>
    );
}

export default LiveTelemetryView;
