// src/sims/LMU/components/widgets/LMURakeAngleWidget.jsx
import React, { useEffect, useState, useMemo } from 'react';
import { FocusableWidget } from '../FocusableWidget';
import { useLMUWebSocket } from '../../hooks/useLMUWebSocket';

export const LMURakeAngleWidget = () => {
    const { telemetry, isConnected } = useLMUWebSocket();
    const [history, setHistory] = useState([]);
    const [maxSamples] = useState(1000);
    const [selectedZone, setSelectedZone] = useState('all');

    useEffect(() => {
        if (!telemetry) return;

        // Calculate rake from ride heights
        const rhFL = telemetry.rideHeightFL || 0;
        const rhFR = telemetry.rideHeightFR || 0;
        const rhRL = telemetry.rideHeightRL || 0;
        const rhRR = telemetry.rideHeightRR || 0;

        const frontAvg = (rhFL + rhFR) / 2;
        const rearAvg = (rhRL + rhRR) / 2;

        // Convert mm difference to approximate degrees
        // ~2.5m wheelbase: rake_degrees = atan((rear-front)/wheelbase) * 180/PI
        const rakeDegrees = Math.atan2((rearAvg - frontAvg), 2500) * (180 / Math.PI);

        const dataPoint = {
            timestamp: Date.now(),
            speed: telemetry.speed || 0,
            rideHeightFL: rhFL,
            rideHeightFR: rhFR,
            rideHeightRL: rhRL,
            rideHeightRR: rhRR,
            rake: rakeDegrees,
            throttle: telemetry.throttle || 0,
            brake: telemetry.brake || 0,
            lapDistance: telemetry.lapDistance || 0
        };

        setHistory(prev => {
            const updated = [...prev, dataPoint];
            return updated.slice(-maxSamples);
        });
    }, [telemetry, maxSamples]);

    const filteredData = useMemo(() => {
        switch (selectedZone) {
            case 'braking':
                return history.filter(d => d.brake > 50);
            case 'mid':
                return history.filter(d => d.throttle > 20 && d.throttle < 90 && d.brake < 10);
            case 'wot':
                return history.filter(d => d.throttle > 95);
            default:
                return history;
        }
    }, [history, selectedZone]);

    const renderTimeSeries = () => {
        if (history.length < 2) {
            return (
                <div className="flex items-center justify-center h-full text-text-tertiary">
                    <div className="text-center">
                        <div className="text-2xl mb-2">📐</div>
                        <div className="text-sm">Collecting ride height data...</div>
                    </div>
                </div>
            );
        }

        const width = 1200;
        const height = 350;
        const padding = { top: 20, right: 100, bottom: 30, left: 100 };
        const chartWidth = width - padding.left - padding.right;
        const chartHeight = height - padding.top - padding.bottom;

        const maxSpeed = Math.max(...history.map(d => d.speed), 1);
        const maxRideHeight = Math.max(...history.map(d => Math.max(d.rideHeightFL, d.rideHeightFR, d.rideHeightRL, d.rideHeightRR)), 100);
        const minRideHeight = Math.min(...history.map(d => Math.min(d.rideHeightFL, d.rideHeightFR, d.rideHeightRL, d.rideHeightRR)), 0);
        const maxRake = Math.max(...history.map(d => Math.abs(d.rake)), 1);

        const xScale = (index) => (index / (history.length - 1)) * chartWidth;
        const yScaleSpeed = (value) => chartHeight - (value / maxSpeed) * chartHeight;
        const yScaleRideHeight = (value) => chartHeight - ((value - minRideHeight) / (maxRideHeight - minRideHeight + 0.1)) * chartHeight;
        const yScaleRake = (value) => chartHeight / 2 - (value / maxRake) * (chartHeight / 2);

        const speedPath = history.map((d, i) => `${i === 0 ? 'M' : 'L'}${xScale(i)},${yScaleSpeed(d.speed)}`).join(' ');
        const rhFLPath = history.map((d, i) => `${i === 0 ? 'M' : 'L'}${xScale(i)},${yScaleRideHeight(d.rideHeightFL)}`).join(' ');
        const rhFRPath = history.map((d, i) => `${i === 0 ? 'M' : 'L'}${xScale(i)},${yScaleRideHeight(d.rideHeightFR)}`).join(' ');
        const rhRLPath = history.map((d, i) => `${i === 0 ? 'M' : 'L'}${xScale(i)},${yScaleRideHeight(d.rideHeightRL)}`).join(' ');
        const rhRRPath = history.map((d, i) => `${i === 0 ? 'M' : 'L'}${xScale(i)},${yScaleRideHeight(d.rideHeightRR)}`).join(' ');
        const rakePath = history.map((d, i) => `${i === 0 ? 'M' : 'L'}${xScale(i)},${yScaleRake(d.rake)}`).join(' ');

        return (
            <svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} className="bg-surface-3">
                <g transform={`translate(${padding.left},${padding.top})`}>
                    <line x1={0} y1={chartHeight / 2} x2={chartWidth} y2={chartHeight / 2} stroke="rgba(255,255,255,0.3)" strokeWidth="1" />
                    <path d={speedPath} fill="none" stroke="#3b82f6" strokeWidth="1.5" opacity="0.6" />
                    <path d={rhFLPath} fill="none" stroke="#22c55e" strokeWidth="1.5" opacity="0.7" />
                    <path d={rhFRPath} fill="none" stroke="#10b981" strokeWidth="1.5" opacity="0.7" strokeDasharray="3,3" />
                    <path d={rhRLPath} fill="none" stroke="#ef4444" strokeWidth="1.5" opacity="0.7" />
                    <path d={rhRRPath} fill="none" stroke="#dc2626" strokeWidth="1.5" opacity="0.7" strokeDasharray="3,3" />
                    <path d={rakePath} fill="none" stroke="#fbbf24" strokeWidth="3" opacity="0.9" />
                    <text x={-10} y={10} fill="#3b82f6" fontSize="10" textAnchor="end">Speed</text>
                    <text x={-10} y={25} fill="#22c55e" fontSize="10" textAnchor="end">Ride Height</text>
                    <text x={chartWidth + 10} y={10} fill="#fbbf24" fontSize="10">Rake: ±{maxRake.toFixed(2)}°</text>
                </g>
            </svg>
        );
    };

    const renderHistograms = () => {
        if (filteredData.length < 10) {
            return (
                <div className="flex items-center justify-center h-full text-text-tertiary">
                    <div className="text-sm uppercase font-black opacity-30 tracking-widest">No Sector Data</div>
                </div>
            );
        }

        const rakeValues = filteredData.map(d => d.rake);
        const minRake = Math.min(...rakeValues);
        const maxRake = Math.max(...rakeValues);
        const binCount = 30;
        const binWidth = (maxRake - minRake) / binCount;

        const bins = Array(binCount).fill(0);
        rakeValues.forEach(value => {
            const binIndex = Math.min(Math.floor((value - minRake) / (binWidth + 0.0001)), binCount - 1);
            bins[binIndex]++;
        });

        const maxBinValue = Math.max(...bins, 1);
        const width = 350;
        const height = 250;
        const padding = { top: 30, right: 20, bottom: 40, left: 50 };
        const chartWidth = width - padding.left - padding.right;
        const chartHeight = height - padding.top - padding.bottom;

        return (
            <div className="p-4">
                <svg width="100%" height="280" viewBox={`0 0 ${width} ${height}`}>
                    <g transform={`translate(${padding.left},${padding.top})`}>
                        <line x1={0} y1={chartHeight} x2={chartWidth} y2={chartHeight} stroke="#666" strokeWidth="1.5" />
                        <line x1={0} y1={0} x2={0} y2={chartHeight} stroke="#666" strokeWidth="1.5" />
                        {bins.map((count, i) => {
                            const barWidth = chartWidth / binCount;
                            const barHeight = (count / maxBinValue) * chartHeight;
                            const x = i * barWidth;
                            const y = chartHeight - barHeight;
                            const rakeValue = minRake + (i + 0.5) * binWidth;
                            const color = rakeValue > 0.5 ? '#22c55e' : rakeValue < -0.5 ? '#ef4444' : '#fbbf24';
                            return (
                                <rect
                                    key={i}
                                    x={x}
                                    y={y}
                                    width={Math.max(barWidth - 1, 1)}
                                    height={barHeight}
                                    fill={color}
                                    opacity="0.7"
                                />
                            );
                        })}
                    </g>
                </svg>
            </div>
        );
    };

    const latest = history[history.length - 1];

    return (
        <FocusableWidget
            title="RAKE & RIDE HEIGHT"
            info={`${isConnected ? '🟢' : '🔴'} Rake: ${latest?.rake.toFixed(2) || 0}° | FL: ${latest?.rideHeightFL.toFixed(0) || 0}mm`}
            toggleKey="r"
        >
            {(isFocused) => (
                <div className="h-full flex flex-col bg-surface-2 rounded-lg overflow-hidden">
                    <div className="flex gap-2 p-2 border-b border-white/5 bg-black/20">
                        {['all', 'braking', 'mid', 'wot'].map(zone => (
                            <button
                                key={zone}
                                onClick={(e) => { e.stopPropagation(); setSelectedZone(zone); }}
                                className={`px-3 py-1 rounded text-[10px] font-black uppercase tracking-tighter transition-colors ${selectedZone === zone ? 'bg-game-color text-white' : 'bg-white/5 text-white/40 hover:bg-white/10'
                                    }`}
                            >
                                {zone}
                            </button>
                        ))}
                    </div>

                    <div className="grid grid-cols-2 gap-4 p-4 flex-1 overflow-hidden">
                        <div className="bg-black/20 rounded-xl overflow-hidden shadow-inner border border-white/5">
                            {renderTimeSeries()}
                        </div>
                        <div className="bg-black/20 rounded-xl overflow-hidden shadow-inner border border-white/5">
                            {renderHistograms()}
                        </div>
                    </div>

                    {latest && (
                        <div className="grid grid-cols-5 gap-2 p-2 border-t border-white/5 text-[9px] bg-black/40">
                            <div>
                                <div className="text-white/40 uppercase">Rake</div>
                                <div className="text-yellow-400 font-mono font-extrabold">{latest.rake.toFixed(2)}°</div>
                            </div>
                            <div>
                                <div className="text-white/40 uppercase">FL</div>
                                <div className="text-green-400 font-mono">{latest.rideHeightFL.toFixed(0)}</div>
                            </div>
                            <div>
                                <div className="text-white/40 uppercase">FR</div>
                                <div className="text-green-400 font-mono">{latest.rideHeightFR.toFixed(0)}</div>
                            </div>
                            <div>
                                <div className="text-white/40 uppercase">RL</div>
                                <div className="text-red-400 font-mono">{latest.rideHeightRL.toFixed(0)}</div>
                            </div>
                            <div>
                                <div className="text-white/40 uppercase">RR</div>
                                <div className="text-red-400 font-mono">{latest.rideHeightRR.toFixed(0)}</div>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </FocusableWidget>
    );
};

export default LMURakeAngleWidget;
