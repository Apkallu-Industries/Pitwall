import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';

/**
 * StrategyPanel - "Newey Mode" Dashboard
 * Visualizes StrategyEngine predictions and stint health.
 */
const StrategyPanel = () => {
    const [prediction, setPrediction] = useState(null);
    const [fuelUpdate, setFuelUpdate] = useState(null);
    const [preparedPit, setPreparedPit] = useState(null);

    useEffect(() => {
        if (!window.electronAPI) return;

        // Listen for strategy events from the backend via Electron bridge
        const cleanupPrediction = window.electronAPI.on('strategy:prediction', (data) => setPrediction(data));
        const cleanupFuel = window.electronAPI.on('strategy:fuel:update', (data) => setFuelUpdate(data));
        const cleanupPreparedPit = window.electronAPI.on('strategy:pit:prepared', (data) => setPreparedPit(data));

        return () => {
            if (cleanupPrediction) cleanupPrediction();
            if (cleanupFuel) cleanupFuel();
            if (cleanupPreparedPit) cleanupPreparedPit();
        };
    }, []);

    if (!prediction) {
        return (
            <div className="p-6 text-gray-500 font-mono italic">
                Strategist analyzing initial laps...
                <div className="mt-2 text-xs opacity-50">Establishing baseline consumption and degradation models.</div>
            </div>
        );
    }

    return (
        <div className="strategy-panel grid grid-cols-1 md:grid-cols-2 gap-4 p-4 font-mono uppercase tracking-tighter">
            {/* STINT HEALTH CARD */}
            <div className="bg-black/40 border border-emerald-500/30 p-4 rounded-lg">
                <div className="text-emerald-400 text-xs mb-2 flex justify-between">
                    <span>Stint Health</span>
                    <span className={prediction.stintHealthScore < 30 ? 'text-red-500 animate-pulse' : ''}>
                        {prediction.stintHealthScore}%
                    </span>
                </div>
                <div className="w-full bg-emerald-950/50 h-2 rounded-full overflow-hidden">
                    <div
                        className="bg-emerald-500 h-full transition-all duration-1000"
                        style={{ width: `${prediction.stintHealthScore}%` }}
                    />
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                    <div className="text-[10px] text-gray-400">Tyre Cliff</div>
                    <div className="text-[10px] text-gray-400 text-right">Lap {prediction.lapsToTyreCliff}</div>
                </div>
            </div>

            {/* FUEL CONSUMPTION CARD */}
            <div className="bg-black/40 border border-blue-500/30 p-4 rounded-lg">
                <div className="text-blue-400 text-xs mb-2">Fuel Optimization</div>
                <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-bold">{fuelUpdate?.avgPerLap?.toFixed(2) || '0.00'}</span>
                    <span className="text-[10px] text-gray-500">L/LAP</span>
                </div>
                <div className="mt-4 flex justify-between items-center">
                    <div className="text-[10px] text-gray-400">Total Empty</div>
                    <div className="text-lg text-blue-200">Lap {prediction.lapsToEmpty}</div>
                </div>
            </div>

            {/* THE TIMELINE (NEWEY MODE) */}
            <div className="md:col-span-2 bg-black/60 border border-white/10 p-4 rounded-lg">
                <div className="text-white/40 text-[10px] mb-4">Tactical Stint Timeline</div>
                <div className="relative h-12 flex items-center px-4">
                    {/* Background track */}
                    <div className="absolute left-4 right-4 h-0.5 bg-white/20" />

                    {/* Recommended Pit Window */}
                    {prediction.recommendedPitLap > 0 && (
                        <div
                            className="absolute bg-emerald-500/20 border-x border-emerald-500/50 h-8 flex items-center justify-center text-[8px] text-emerald-400"
                            style={{
                                left: `${(prediction.recommendedPitLap / 30) * 100}%`,
                                width: '10%'
                            }}
                        >
                            BOX WINDOW
                        </div>
                    )}

                    {/* Prediction Marker */}
                    <div
                        className="absolute w-2 h-2 bg-emerald-500 rounded-full shadow-[0_0_10px_rgba(16,185,129,0.8)]"
                        style={{ left: `${(prediction.recommendedPitLap / 30) * 100}%` }}
                    />
                </div>
                <div className="flex justify-between text-[8px] text-gray-600 mt-2 px-4">
                    <span>LAP 0</span>
                    <span>LAP 15</span>
                    <span>LAP 30</span>
                </div>
            </div>

            {/* STRATEGY PREPARED OVERLAY */}
            {preparedPit && (
                <div className="md:col-span-2 bg-emerald-500/10 border border-emerald-500 p-3 rounded flex justify-between items-center animate-pulse">
                    <div>
                        <div className="text-emerald-400 text-[10px] font-bold">TACTICAL ALERT: PIT WINDOW OPEN</div>
                        <div className="text-white text-xs">REASON: {preparedPit.reason} | FUEL: +{preparedPit.recommendedFuel}L</div>
                    </div>
                    <button
                        className="bg-emerald-500 text-black px-4 py-1 text-[10px] font-bold rounded hover:bg-emerald-400 transition-colors"
                        onClick={async () => {
                            if (!window.electronAPI) return;
                            try {
                                if (preparedPit.recommendedFuel > 0) {
                                    await window.electronAPI.invoke('automation:dispatch', {
                                        command: 'SET_PIT_FUEL',
                                        params: { amount: preparedPit.recommendedFuel }
                                    });
                                }
                                await window.electronAPI.invoke('automation:dispatch', {
                                    command: 'SET_PIT_TYRES',
                                    params: { type: 'standard' }
                                });
                                toast.success("Pit rituals armed and staged.");
                            } catch (e) {
                                toast.error("Failed to arm rituals: " + e.message);
                            }
                        }}
                    >
                        ARM PIT STOP
                    </button>
                </div>
            )}
        </div>
    );
};

export default StrategyPanel;
