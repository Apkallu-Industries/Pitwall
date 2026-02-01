const { MongoClient } = require('mongodb');

// The "Old World" - verified legacy whitelist keys that drove the previous version
const LEGACY_KEYS = [
    'Speed', 'RPM', 'Gear', 'Throttle', 'Brake', 'Clutch', 'SteeringWheelAngle',
    'Lap', 'LapDistPct', 'FuelLevel', 'AirTemp', 'TrackTempCrew',
    'LFtempCL', 'RFtempCL', 'LRtempCL', 'RRtempCL',
    'LFwearL', 'RFwearL', 'LRwearL', 'RRwearL',
    'LatAccel', 'LongAccel', 'VertAccel'
];

// The "New World" - samples of high-fidelity physics previously inaccessible
const SOVEREIGN_KEYS = [
    'LFshockDefl', 'RFshockDefl', 'LRshockDefl', 'RRshockDefl',
    'LFshockVel', 'RFshockVel', 'LRshockVel', 'RRshockVel',
    'Yaw', 'Pitch', 'Roll', 
    'YawRate', 'PitchRate', 'RollRate',
    'SolarAltitude', 'SolarAzimuth', 'WindVel', 'WindDir',
    'OilTemp', 'WaterTemp', 'ManifoldPress', 'Voltage'
];

async function runParityCheck() {
    const uri = 'mongodb://127.0.0.1:27017';
    const client = new MongoClient(uri);

    try {
        await client.connect();
        
        console.log('═══════════════════════════════════════════════════════════════');
        console.log('🏛️  CATHEDRAL PARITY VERIFICATION: N-API VS LEGACY');
        console.log('═══════════════════════════════════════════════════════════════');

        // Fetch latest high-fidelity frame
        const docs = await client.db('ddre').collection('cathedral_lap_frames')
            .find({})
            .sort({ _id: -1 })
            .limit(1)
            .toArray();

        if (docs.length === 0) {
            console.error('❌ No frames found to verify.');
            return;
        }

        const doc = docs[0];
        console.log(`📅 Latest Lap Document: ${doc.createdAt || new Date().toISOString()}`);
        console.log(`🏎️  Track: ${doc.trackName}, Car: ${doc.carName}, Lap: ${doc.lapNumber}`);
        
        if (!doc.frames || doc.frames.length === 0) {
             console.error('❌ Document found but contain no frames.');
             return;
        }

        // Analyze a sample frame (middle of the lap)
        const frame = doc.frames[Math.floor(doc.frames.length / 2)];
        
        // Define telemetry source for legacy check (try rawAll first, but validation needs root frame too)
        const telemetry = frame.rawAll || frame.raw || frame; 
        
        // Check structural integrity of the wrapper vs the raw payload
        const rootFrame = frame;

        const availableKeys = Object.keys(telemetry);
        
        console.log(`💾 Frame Count in Lap:     ${doc.frames.length}`);
        console.log(`💾 Variables per Frame:    ${availableKeys.length}`);
        
        // 1. Verify Legacy Parity
        console.log('\n🔍 STEP 1: LEGACY PARITY & INTEGRITY CHECK');
        let legacyCount = 0;
        let legacyMissing = [];
        
        LEGACY_KEYS.forEach(key => {
            if (telemetry[key] !== undefined) {
                legacyCount++;
            } else {
                legacyMissing.push(key);
            }
        });

        if (legacyMissing.length === 0) {
            console.log(`✅ ALL ${LEGACY_KEYS.length} Legacy keys present.`);
        } else {
            console.log(`⚠️ MISSING Legacy keys: ${legacyMissing.join(', ')}`);
        }

        // Integrity Checks
        console.log('\n⚖️  STEP 1.5: INTERNAL CONSISTENCY (Parity)');
        
        // Speed Parity: Compare Root Frame 'carState.speedKph' vs Raw Telemetry 'Speed'
        const rawSpeedMs = telemetry.Speed || 0; // m/s
        const structuredSpeedKph = rootFrame.carState ? rootFrame.carState.speedKph : -1;
        
        if (structuredSpeedKph !== -1) {
             const convertedSpeedKph = rawSpeedMs * 3.6;
             // Allow rounding differences (since carState.speedKph is rounded in client.cjs)
             const diff = Math.abs(convertedSpeedKph - structuredSpeedKph);
             
             if (diff < 1.0) {
                 console.log(`✅ HYBRID STRUCTURE MATCH: Speed verified (${convertedSpeedKph.toFixed(2)} kph vs ${structuredSpeedKph} kph)`);
             } else {
                 console.log(`❌ HYBRID STRUCTURE DRIFT: Speed mismatch (${convertedSpeedKph.toFixed(2)} kph vs ${structuredSpeedKph} kph)`);
             }
        } else {
             console.log(`⚠️ SKIP: carState structure missing from saved frame.`);
        }

        // Lap Distance Normality
        const lapPct = telemetry.LapDistPct || (rootFrame.position ? rootFrame.position.lapDistPct : -1);
        if (lapPct >= 0 && lapPct <= 1.0) {
             console.log(`✅ DATA NORMALITY: LapDistPct is valid (${lapPct.toFixed(4)})`);
        } else {
             console.log(`❌ DATA NORMALITY: LapDistPct out of range (${lapPct})`);
        }

        // 2. new capabilities
        console.log('\n🚀 STEP 2: SOVEREIGN CAPABILITIES CHECK');
        let sovereignCount = 0;
        SOVEREIGN_KEYS.forEach(key => {
            if (telemetry[key] !== undefined) {
                sovereignCount++;
                const val = telemetry[key];
                const displayVal = typeof val === 'number' ? val.toFixed(4) : val;
                console.log(`   ✨ ${key.padEnd(15)} : ${displayVal}`);
            }
        });

        // 3. Score
        const improvement = Math.round(((availableKeys.length - LEGACY_KEYS.length) / LEGACY_KEYS.length) * 100);
        console.log('\n📊 FINAL VERDICT');
        console.log(`   Legacy Variable Count    : ~${LEGACY_KEYS.length}`);
        console.log(`   N-API Variable Count     : ${availableKeys.length}`);
        console.log(`   Data Fidelity Uplift     : +${improvement}%`);
        
        if (availableKeys.length > 300 && legacyMissing.length === 0) {
             console.log('\n🏆 RESULT: SOVEREIGN STATUS CONFIRMED. SYSTEM IS ALIVE.');
        } else {
             console.log('\n⚠️ RESULT: PARITY CHECK FAILED OR INCOMPLETE.');
        }

    } catch (err) {
        console.error('Check failed:', err);
    } finally {
        await client.close();
    }
}

runParityCheck();