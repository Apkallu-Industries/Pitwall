// src/sims/LMU/components/widgets/LMUHybridRegenWidget.jsx
import React, { useEffect, useState } from 'react';
import { FocusableWidget } from '../FocusableWidget';
import { useLMUWebSocket } from '../../hooks/useLMUWebSocket';

export const LMUHybridRegenWidget = () => {
    const { telemetry, isConnected } = useLMUWebSocket();
    const [history, setHistory] = useState([]);
    const [maxSamples] = useState(300); // 30 seconds at 10Hz
    const [viewMode, setViewMode] = useState('timeseries');

    useEffect(() => {
        if (!telemetry) return;

        const dataPoint = {
            timestamp: Date.now(),
            speed: telemetry.speed || 0,
            brake: telemetry.brake || 0,
            gLong: telemetry.gLong || 0,
            brakePower: (telemetry.brake || 0) * (telemetry.speed || 0) / 100, // Simplified calc
            hysChargePower: telemetry.ersRecoveryRate || 0,
            hysChargeRate: telemetry.ersRecoveryRate || 0,
            hysBatteryState: telemetry.ersBatteryLevel || 0,
            hysDeployLimit: telemetry.ersDeployLimit || 100
        };

        setHistory(prev => {
            const updated = [...prev, dataPoint];
            return updated.slice(-maxSamples);
        });
    }, [telemetry, maxSamples]);

    const renderTimeSeries = () => {
        if (history.length < 2) {
            return (
                <div className="flex items-center justify-center h-full text-text-tertiary">
                    <div className="text-center">
                        <div className="text-2xl mb-2">⚡</div>
                        <div className="text-sm">Collecting hybrid data...</div>
                    </div>
                </div>
            );
        }

        const width = 1200;
        const height = 450;
        const padding = { top: 20, right: 100, bottom: 30, left: 120 };
        const chartWidth = width - padding.left - padding.right;
        const chartHeight = height - padding.top - padding.bottom;

        // Scale calculations
        const maxSpeed = Math.max(...history.map(d => d.speed), 1);
        const maxBrake = 100;
        const maxGLong = Math.max(...history.map(d => Math.abs(d.gLong)), 0.1);
        const maxBrakePower = Math.max(...history.map(d => d.brakePower), 1);
        const maxChargeRate = Math.max(...history.map(d => d.hysChargeRate), 1);
        const maxBattery = 100;

        const xScale = (index) => (index / (history.length - 1)) * chartWidth;
        const yScaleSpeed = (value) => chartHeight - (value / maxSpeed) * chartHeight;
        const yScaleBrake = (value) => chartHeight - (value / maxBrake) * chartHeight;
        const yScaleGLong = (value) => chartHeight - ((value + maxGLong) / (2 * maxGLong)) * chartHeight;
        const yScalePower = (value) => chartHeight - (value / maxBrakePower) * chartHeight;
        const yScaleChargeRate = (value) => chartHeight - (value / maxChargeRate) * chartHeight;
        const yScaleBattery = (value) => chartHeight - (value / maxBattery) * chartHeight;

        // Generate path strings
        const speedPath = history.map((d, i) => `${i === 0 ? 'M' : 'L'}${xScale(i)},${yScaleSpeed(d.speed)}`).join(' ');
        const brakePath = history.map((d, i) => `${i === 0 ? 'M' : 'L'}${xScale(i)},${yScaleBrake(d.brake)}`).join(' ');
        const gLongPath = history.map((d, i) => `${i === 0 ? 'M' : 'L'}${xScale(i)},${yScaleGLong(d.gLong)}`).join(' ');
        const brakePowerPath = history.map((d, i) => `${i === 0 ? 'M' : 'L'}${xScale(i)},${yScalePower(d.brakePower)}`).join(' ');
        const chargeRatePath = history.map((d, i) => `${i === 0 ? 'M' : 'L'}${xScale(i)},${yScaleChargeRate(d.hysChargeRate)}`).join(' ');
        const batteryPath = history.map((d, i) => `${i === 0 ? 'M' : 'L'}${xScale(i)},${yScaleBattery(d.hysBatteryState)}`).join(' ');

        return (
            <svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} className="bg-surface-3">
                <g transform={`translate(${padding.left},${padding.top})`}>
                    {/* Grid */}
                    {[0, 0.25, 0.5, 0.75, 1].map(ratio => (
                        <line
                            key={ratio}
                            x1={0}
                            y1={ratio * chartHeight}
                            x2={chartWidth}
                            y2={ratio * chartHeight}
                            stroke="rgba(255,255,255,0.1)"
                            strokeWidth="1"
                        />
                    ))}

                    {/* Data lines */}
                    <path d={speedPath} fill="none" stroke="#3b82f6" strokeWidth="2" opacity="0.8" />
                    <path d={brakePath} fill="none" stroke="#ef4444" strokeWidth="2" opacity="0.8" />
                    <path d={gLongPath} fill="none" stroke="#a855f7" strokeWidth="2" opacity="0.8" />
                    <path d={brakePowerPath} fill="none" stroke="#eab308" strokeWidth="2" opacity="0.8" />
                    <path d={chargeRatePath} fill="none" stroke="#f97316" strokeWidth="2.5" opacity="0.9" />
                    <path d={batteryPath} fill="none" stroke="#22c55e" strokeWidth="2" opacity="0.8" />

                    {/* Y-axis labels */}
                    <text x={-10} y={5} fill="#3b82f6" fontSize="10" textAnchor="end">Speed: {maxSpeed.toFixed(0)} km/h</text>
                    <text x={-10} y={20} fill="#ef4444" fontSize="10" textAnchor="end">Brake: {maxBrake}%</text>
                    <text x={-10} y={35} fill="#a855f7" fontSize="10" textAnchor="end">G-Long: ±{maxGLong.toFixed(2)}g</text>
                    <text x={-10} y={50} fill="#eab308" fontSize="10" textAnchor="end">Power: {maxBrakePower.toFixed(0)} kW</text>
                    <text x={chartWidth + 10} y={5} fill="#f97316" fontSize="10">Charge: {maxChargeRate.toFixed(1)}%</text>
                    <text x={chartWidth + 10} y={20} fill="#22c55e" fontSize="10">Battery: {maxBattery}%</text>
                </g>
            </svg>
        );
    };

    const renderScatterPlots = () => {
        if (history.length < 10) {
            return (
                <div className="flex items-center justify-center h-full text-text-tertiary">
                    <div className="text-sm">Insufficient data for scatter plots</div>
                </div>
            );
        }

        const width = 400;
        const height = 200;
        const padding = 40;
        const chartWidth = width - 2 * padding;
        const chartHeight = height - 2 * padding;

        const maxBrake = Math.max(...history.map(d => d.brake), 1);
        const maxGLong = Math.max(...history.map(d => Math.abs(d.gLong)), 1);
        const maxChargeRate = Math.max(...history.map(d => d.hysChargeRate), 1);
        const maxSpeed = Math.max(...history.map(d => d.speed), 1);

        return (
            <div className="grid grid-cols-2 gap-4 p-4">
                {/* Charge Rate vs Brake */}
                <div className="bg-surface-4 rounded p-2">
                    <div className="text-xs text-text-secondary mb-2">Charge Rate vs Brake</div>
                    <svg width="100%" height="180" viewBox={`0 0 ${width} ${height}`}>
                        <g transform={`translate(${padding},${padding})`}>
                            <line x1={0} y1={chartHeight} x2={chartWidth} y2={chartHeight} stroke="#666" />
                            <line x1={0} y1={0} x2={0} y2={chartHeight} stroke="#666" />
                            {history.map((d, i) => (
                                <circle
                                    key={i}
                                    cx={(d.brake / maxBrake) * chartWidth}
                                    cy={chartHeight - (d.hysChargeRate / maxChargeRate) * chartHeight}
                                    r="2"
                                    fill={`hsl(${(d.speed / maxSpeed) * 120}, 80%, 50%)`}
                                    opacity="0.6"
                                />
                            ))}
                            <text x={chartWidth / 2} y={chartHeight + 25} fill="#999" fontSize="10" textAnchor="middle">Brake %</text>
                            <text x={-25} y={chartHeight / 2} fill="#999" fontSize="10" textAnchor="middle" transform={`rotate(-90, -25, ${chartHeight / 2})`}>Charge Rate %</text>
                        </g>
                    </svg>
                </div>

                {/* Charge Rate vs G-Long */}
                <div className="bg-surface-4 rounded p-2">
                    <div className="text-xs text-text-secondary mb-2">Charge Rate vs G-Long</div>
                    <svg width="100%" height="180" viewBox={`0 0 ${width} ${height}`}>
                        <g transform={`translate(${padding},${padding})`}>
                            <line x1={0} y1={chartHeight} x2={chartWidth} y2={chartHeight} stroke="#666" />
                            <line x1={0} y1={0} x2={0} y2={chartHeight} stroke="#666" />
                            {history.map((d, i) => (
                                <circle
                                    key={i}
                                    cx={(Math.abs(d.gLong) / maxGLong) * chartWidth}
                                    cy={chartHeight - (d.hysChargeRate / maxChargeRate) * chartHeight}
                                    r="2"
                                    fill={`hsl(${(d.brake / 100) * 60}, 80%, 50%)`}
                                    opacity="0.6"
                                />
                            ))}
                            <text x={chartWidth / 2} y={chartHeight + 25} fill="#999" fontSize="10" textAnchor="middle">G-Long (abs)</text>
                            <text x={-25} y={chartHeight / 2} fill="#999" fontSize="10" textAnchor="middle" transform={`rotate(-90, -25, ${chartHeight / 2})`}>Charge Rate %</text>
                        </g>
                    </svg>
                </div>
            </div>
        );
    };

    const latest = history[history.length - 1];

    return (
        <FocusableWidget
            title="HYBRID REGEN"
            info={`${isConnected ? '🟢' : '🔴'} Battery: ${latest?.hysBatteryState.toFixed(1) || 0}% | Charge: ${latest?.hysChargeRate.toFixed(1) || 0}%`}
            toggleKey="h"
        >
            {(isFocused) => (
                <div className="h-full flex flex-col bg-surface-2 rounded-lg overflow-hidden">
                    <div className="flex gap-2 p-2 border-b border-border bg-black/20">
                        <button
                            onClick={(e) => { e.stopPropagation(); setViewMode('timeseries'); }}
                            className={`px-3 py-1 rounded text-[10px] font-black uppercase tracking-tighter transition-colors ${viewMode === 'timeseries' ? 'bg-game-color text-white' : 'bg-white/5 text-white/40 hover:bg-white/10'
                                }`}
                        >
                            Time Series
                        </button>
                        <button
                            onClick={(e) => { e.stopPropagation(); setViewMode('scatter'); }}
                            className={`px-3 py-1 rounded text-[10px] font-black uppercase tracking-tighter transition-colors ${viewMode === 'scatter' ? 'bg-game-color text-white' : 'bg-white/5 text-white/40 hover:bg-white/10'
                                }`}
                        >
                            Scatter Plots
                        </button>
                    </div>

                    <div className="flex-1 overflow-hidden">
                        {viewMode === 'timeseries' ? renderTimeSeries() : renderScatterPlots()}
                    </div>

                    {latest && (
                        <div className="grid grid-cols-4 gap-2 p-2 border-t border-white/5 text-[9px] bg-black/40">
                            <div>
                                <div className="text-white/40 uppercase">Speed</div>
                                <div className="text-blue-400 font-mono font-bold">{latest.speed.toFixed(0)} km/h</div>
                            </div>
                            <div>
                                <div className="text-white/40 uppercase">Brake</div>
                                <div className="text-red-400 font-mono font-bold">{latest.brake.toFixed(0)}%</div>
                            </div>
                            <div>
                                <div className="text-white/40 uppercase">Charge</div>
                                <div className="text-orange-400 font-mono font-bold">{latest.hysChargeRate.toFixed(1)}%</div>
                            </div>
                            <div>
                                <div className="text-white/40 uppercase">Battery</div>
                                <div className="text-green-400 font-mono font-bold">{latest.hysBatteryState.toFixed(1)}%</div>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </FocusableWidget>
    );
};

export default LMUHybridRegenWidget;
