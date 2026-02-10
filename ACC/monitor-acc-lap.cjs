const AccAdapter = require('./adapter/acc-adapter.cjs');

async function monitor() {
    console.log('--- ACC Lap Monitor ---');
    console.log('Waiting for data... (Press Ctrl+C to stop)');

    const adapter = new AccAdapter();
    let currentSector = -1;
    let lastLap = -1;
    let trackName = 'Unknown';

    adapter.on('telemetry:sessionInfo', (info) => {
        if (info.trackName !== trackName) {
            trackName = info.trackName;
            console.log(`[TRACK] ${info.trackName} | Car: ${info.carName}`);
        }
    });

    adapter.on('telemetry:frame', (frame) => {
        if (!frame.signals || !frame.raw || !frame.raw.graphics) return;

        const g = frame.raw.graphics;

        // Sector Change
        if (g.currentSectorIndex !== currentSector) {
            console.log(`[SECTOR] Sector ${currentSector} -> ${g.currentSectorIndex} | Last Sector Time: ${g.lastSectorTime}ms`);
            currentSector = g.currentSectorIndex;
        }

        // Lap Change
        if (g.completedLaps !== lastLap) {
            if (lastLap !== -1) {
                console.log(`[LAP] Lap ${lastLap} Completed | Time: ${(g.iLastTime / 1000).toFixed(3)}s`);
            }
            lastLap = g.completedLaps;
        }

        // Periodic Status (every ~5s)
        if (frame.raw.packetId % 300 === 0) {
            const speed = Math.round(frame.signals.speedKmh || 0);
            const rpm = frame.signals.rpm || 0;
            const gear = frame.signals.gear || 0;
            console.log(`[STATUS] Lap: ${g.completedLaps + 1} | Sec: ${g.currentSectorIndex} | Spd: ${speed} | RPM: ${rpm} | Gear: ${gear}`);
        }
    });

    const success = await adapter.start();
    if (!success) {
        console.error('Failed to start adapter.');
    }
}

monitor();
