/**
 * Telemetry Session Engine
 * Aggregates TelemetryFrames into laps and emits LapCompletedEvent
 */

const backendEmitter = require('./backendEmitter.cjs');

// Session state
let currentLapBuffer = [];
let completedLaps = [];
let lastLapDistPct = 0;
let currentLap = 0;
let lapStartTime = null;
let sessionInfo = null;

// Configurable
const SECTOR_COUNT = 3; // Divide lap into N sectors

/**
 * Process incoming TelemetryFrame
 */
function processFrame(frame) {
    if (!frame || !frame.position) return;
    
    const { lap, lapDistPct } = frame.position;
    
    // Update session info from frame
    if (frame.session) {
        sessionInfo = frame.session;
    }
    
    // Detect lap crossing (lapDistPct wraps from ~1.0 to ~0.0)
    if (lastLapDistPct > 0.9 && lapDistPct < 0.1 && currentLapBuffer.length > 0) {
        completeLap(frame);
    }
    
    // Track lap number changes
    if (lap !== currentLap) {
        currentLap = lap;
        lapStartTime = frame.timestampHost;
    }
    
    // Add frame to current lap buffer
    currentLapBuffer.push(frame);
    lastLapDistPct = lapDistPct;
}

/**
 * Complete current lap and emit LapCompletedEvent
 */
function completeLap(crossingFrame) {
    const lapTime = crossingFrame.timestampHost - (lapStartTime || crossingFrame.timestampHost);
    const lapNumber = currentLap;
    
    // Aggregate lap data
    const aggregates = calculateAggregates(currentLapBuffer);
    const sectors = calculateSectors(currentLapBuffer);
    
    const lapEvent = {
        source: 'iracing',
        lapNumber,
        lapTime, // in ms
        lapTimeSeconds: (lapTime / 1000).toFixed(3),
        session: sessionInfo,
        sectors,
        aggregates,
        frameCount: currentLapBuffer.length,
        completedAt: Date.now()
    };
    
    completedLaps.push(lapEvent);
    
    console.log(`[SessionEngine] 🏁 Lap ${lapNumber} completed: ${lapEvent.lapTimeSeconds}s (${lapEvent.frameCount} frames)`);
    
    // Emit for downstream consumers (Setup Analyzer, LM Studio, UI)
    backendEmitter.emit('telemetry:lapCompleted', lapEvent);
    
    // Reset for next lap
    currentLapBuffer = [crossingFrame];
    lapStartTime = crossingFrame.timestampHost;
}

/**
 * Calculate aggregate statistics from lap buffer
 */
function calculateAggregates(frames) {
    if (frames.length === 0) return {};
    
    let minSpeed = Infinity;
    let maxSpeed = 0;
    let totalThrottle = 0;
    let totalBrake = 0;
    let gearUsage = {};
    let brakePoints = [];
    let lastBraking = false;
    
    for (let i = 0; i < frames.length; i++) {
        const f = frames[i];
        const speed = f.carState?.speedKph || 0;
        const throttle = f.carState?.throttle || 0;
        const brake = f.carState?.brake || 0;
        const gear = f.carState?.gear || 0;
        
        minSpeed = Math.min(minSpeed, speed);
        maxSpeed = Math.max(maxSpeed, speed);
        totalThrottle += throttle;
        totalBrake += brake;
        
        // Track gear usage
        gearUsage[gear] = (gearUsage[gear] || 0) + 1;
        
        // Detect brake points (brake > 0.5 and wasn't braking before)
        if (brake > 0.5 && !lastBraking) {
            brakePoints.push({
                lapDistPct: f.position?.lapDistPct || 0,
                speed,
                brake
            });
        }
        lastBraking = brake > 0.5;
    }
    
    return {
        minSpeed: Math.round(minSpeed),
        maxSpeed: Math.round(maxSpeed),
        avgThrottle: (totalThrottle / frames.length).toFixed(2),
        avgBrake: (totalBrake / frames.length).toFixed(2),
        gearUsage,
        brakePointCount: brakePoints.length,
        brakePoints: brakePoints.slice(0, 10) // Limit to first 10
    };
}

/**
 * Divide lap into sectors and calculate per-sector stats
 */
function calculateSectors(frames) {
    const sectors = [];
    const sectorSize = 1.0 / SECTOR_COUNT;
    
    for (let i = 0; i < SECTOR_COUNT; i++) {
        const sectorStart = i * sectorSize;
        const sectorEnd = (i + 1) * sectorSize;
        
        const sectorFrames = frames.filter(f => {
            const dist = f.position?.lapDistPct || 0;
            return dist >= sectorStart && dist < sectorEnd;
        });
        
        if (sectorFrames.length > 0) {
            const speeds = sectorFrames.map(f => f.carState?.speedKph || 0);
            const throttles = sectorFrames.map(f => f.carState?.throttle || 0);
            const brakes = sectorFrames.map(f => f.carState?.brake || 0);
            
            sectors.push({
                sectorId: i + 1,
                startPct: sectorStart,
                endPct: sectorEnd,
                frameCount: sectorFrames.length,
                minSpeed: Math.round(Math.min(...speeds)),
                maxSpeed: Math.round(Math.max(...speeds)),
                avgThrottle: (throttles.reduce((a, b) => a + b, 0) / throttles.length).toFixed(2),
                avgBrake: (brakes.reduce((a, b) => a + b, 0) / brakes.length).toFixed(2)
            });
        }
    }
    
    return sectors;
}

/**
 * Get completed laps for this session
 */
function getCompletedLaps() {
    return completedLaps;
}

/**
 * Get latest lap
 */
function getLatestLap() {
    return completedLaps[completedLaps.length - 1] || null;
}

/**
 * Reset session state (call when session changes)
 */
function resetSession() {
    currentLapBuffer = [];
    completedLaps = [];
    lastLapDistPct = 0;
    currentLap = 0;
    lapStartTime = null;
    sessionInfo = null;
    console.log('[SessionEngine] Session reset');
}

// Subscribe to telemetry frames
backendEmitter.on('telemetry:frame', processFrame);

// Export API
module.exports = {
    processFrame,
    getCompletedLaps,
    getLatestLap,
    resetSession
};
