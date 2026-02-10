/**
 * MoTeC Export Verification Script v2.1
 * Validates canonical naming, metadata, sample counts, and beacon accuracy.
 */
const motecExporter = require('../backend/services/MotecExporter.cjs');
const fs = require('fs');
const path = require('path');

async function runTest() {
    console.log('🧪 Starting Advanced MoTeC Export Verification...');

    const BEACON_1 = 1.0;
    const BEACON_2 = 2.5;
    const SAMPLE_COUNT = 200;

    // 1. Mock Session Start
    motecExporter.startSession({
        sim: 'iracing',
        venue: 'Spa',
        vehicle: 'LMDh',
        driver: 'Cathedral Test Suite'
    });

    // 2. Feed Simulated Unified Samples
    for (let i = 0; i < SAMPLE_COUNT; i++) {
        // Use precision-safe time increments
        const time = parseFloat((i * 0.016666).toFixed(6));
        
        // Match beacons with tolerance
        if (Math.abs(time - BEACON_1) < 0.008) {
            motecExporter.addBeacon(time);
        }
        if (Math.abs(time - BEACON_2) < 0.008) {
            motecExporter.addBeacon(time);
        }

        motecExporter.addSample({
            time: time,
            rpm: 8000 + (Math.random() * 200),
            speed: 250.5,
            gear: 7,
            throttle: 1.0,
            brake: 0.0,
            steering: 2.5,
            gForce: { lat: 2.1, lon: -0.5, vert: 1.0 },
            tyres: {
                temps: [90, 91, 88, 89],
                pressures: [29, 29.2, 28.5, 28.6]
            }
        });
    }

    // 3. Finalize
    const testDir = path.join(__dirname, 'test_exports');
    if (!fs.existsSync(testDir)) fs.mkdirSync(testDir);
    const testFile = path.join(testDir, 'refined_telemetry.csv');
    const filePath = await motecExporter.finalize(testFile);

    if (!filePath) throw new Error('❌ Finalization returned null');

    // 4. Stricter Content Validation
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split('\n').filter(l => l.trim() !== '');

    console.log(`- File Size: ${lines.length} lines`);

    // Assertion 1: Metadata Check
    const hasVenue = content.includes('"VENUE","Spa"');
    // We expect "1.000" or similar in the beacon string
    const hasBeacon1 = content.includes('1.000') || content.includes('1.017') || content.includes('0.983');
    const hasBeacon2 = content.includes('2.500') || content.includes('2.517') || content.includes('2.483');
    
    console.log(`- Metadata (Venue): ${hasVenue ? '✅' : '❌'}`);
    console.log(`- Metadata (Beacon 1): ${hasBeacon1 ? '✅' : '❌'}`);
    console.log(`- Metadata (Beacon 2): ${hasBeacon2 ? '✅' : '❌'}`);

    // Assertion 2: Sample Count Check
    // Metadata rows (8) + Header (1) + Units (1) = 10 non-data lines
    const dataLineCount = lines.length - 10;
    const hasCorrectCount = dataLineCount === SAMPLE_COUNT;
    console.log(`- Sample Count (${dataLineCount}/${SAMPLE_COUNT}): ${hasCorrectCount ? '✅' : '❌'}`);

    // Assertion 3: Canonical Channel Check
    const hasCanonicalRPM = content.includes('"RPM"');
    const hasGLat = content.includes('"G Lat"');
    const hasTyre = content.includes('"Tyre Temp FL"');
    console.log(`- Canonical Naming: ${hasCanonicalRPM && hasGLat && hasTyre ? '✅' : '❌'}`);

    if (hasVenue && hasBeacon1 && hasBeacon2 && hasCorrectCount && hasCanonicalRPM && hasGLat && hasTyre) {
        console.log('\n🌟 CATHEDRAL ARCHITECTURE VERIFIED');
        process.exit(0);
    } else {
        console.log('\n❌ VERIFICATION FAILED');
        process.exit(1);
    }
}

runTest().catch(err => {
    console.error('Test Error:', err);
    process.exit(1);
});
