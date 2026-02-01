import React, { useMemo } from 'react';

/**
 * IracingRelative - Relative position display
 * Sacred Stream Compliant: Basic frame data
 * Note: Full relative data requires extended telemetry stream
 */
export function IracingRelative({ frame, telemetry, className = '' }) {
    // Guard against missing data - require either frame or legacy telemetry
    if (!frame && (!telemetry?.session?.DriverInfo?.Drivers)) {
        return (
            <div className={`iracing-relative ${className} p-4 text-center rounded bg-slate-900/50 backdrop-blur`}>
                <p className="text-gray-400 text-sm animate-pulse">Waiting for Grid...</p>
            </div>
        );
    }

    // For now, relative data comes from extended telemetry, not Sacred Stream
    // Sacred Stream focus is on driver's own telemetry
    const session = telemetry?.session;
    const physics = telemetry?.physics;

    // Memoize driver list processing for performance
    const drivers = useMemo(() => {
        if (!session?.DriverInfo?.Drivers) return [];

        const driverList = [];
        const playerIdx = session.DriverInfo.DriverCarIdx || 0;
        const playerLapDist = physics?.CarIdxLapDistPct?.[playerIdx] || 0;

        // Track limits (approximate for gap calc wrapped around track)
        // Note: TrackLength is usually in WeekendInfo, we need to pass it down or infer
        // For now we use simple linear gap or relative difference

        const rawDrivers = session.DriverInfo.Drivers || [];

        for (let i = 0; i < rawDrivers.length; i++) {
            const driver = rawDrivers[i];
            const lapDist = physics?.CarIdxLapDistPct?.[i] || -1;

            // Filter out cars not on track (lapDist -1 indicates disconnected/pit-stall sometimes)
            if (lapDist === -1) continue;

            let gap = lapDist - playerLapDist;

            // Wrap gap logic (simple version: -0.5 to 0.5 range)
            if (gap > 0.5) gap -= 1.0;
            if (gap < -0.5) gap += 1.0;

            // Convert gap to seconds (approximate) if we had track length / speed
            // For relative native, we often just want distance % or time if available.
            // iRacing provides time gaps natively via specific vars, but calculating from DistPct is reliable fallback.

            driverList.push({
                id: i,
                position: physics?.CarIdxPosition?.[i] || 0,
                name: driver.UserName || `Car ${i}`,
                number: driver.CarNumber,
                irating: driver.IRating,
                gap: gap, // Keep as % for now
                isSelf: i === playerIdx,
                classColor: `#${(driver.CarClassColor || 0xFFFFFF).toString(16).padStart(6, '0')}`
            });
        }

        // Sort by gap (nearest to player)
        driverList.sort((a, b) => a.gap - b.gap);

        // Find self index in sorted list
        const selfIndex = driverList.findIndex(d => d.isSelf);

        // Get window (e.g. 3 behind, 3 ahead) -> 7 items total
        // Handle array wrap-around for circular buffer effect?
        // For simple relative list:
        // We want drivers with gap -X to +X

        return driverList.filter(d => Math.abs(d.gap) < 0.2); // Show cars within 20% of track
    }, [session, physics]); // Re-calc on physics update

    return (
        <div className={`iracing-relative w-full font-mono text-xs ${className}`}>
            <div className="bg-slate-950/90 border border-slate-800 rounded overflow-hidden">
                <div className="bg-slate-900 border-b border-slate-800 p-1 px-2 flex justify-between items-center">
                    <span className="font-bold text-slate-300">RELATIVE</span>
                    <span className="text-[10px] text-emerald-500 uppercase">Live</span>
                </div>

                <div className="flex flex-col">
                    {drivers.map((driver) => (
                        <div
                            key={driver.id}
                            className={`flex items-center justify-between p-1 px-2 border-b border-slate-800/50 ${driver.isSelf ? 'bg-amber-500/20 text-amber-300 font-bold' : ''
                                }`}
                        >
                            <div className="flex items-center gap-2 w-1/2 overflow-hidden">
                                <span className={`w-1 h-3 rounded-full`} style={{ backgroundColor: driver.classColor }}></span>
                                <span className="w-4 text-slate-500 text-right">#{driver.number}</span>
                                <span className="truncate">{driver.name}</span>
                            </div>
                            <div className="w-1/4 text-right">
                                {driver.isSelf
                                    ? <span className="text-amber-500">YOU</span>
                                    : <span className={driver.gap > 0 ? "text-red-400" : "text-emerald-400"}>
                                        {driver.gap > 0 ? '+' : ''}{(driver.gap * 100).toFixed(1)}%
                                    </span>
                                }
                            </div>
                        </div>
                    ))}

                    {drivers.length === 0 && (
                        <div className="p-4 text-center text-slate-600 italic">
                            No cars nearby
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
