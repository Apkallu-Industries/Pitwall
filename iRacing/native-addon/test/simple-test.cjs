// Simple smoke test for the iRacing N-API addon
const path = require('path');

try {
    // Load the native addon
    const addon = require('../build/Release/iracing_native.node');
    
    console.log('✅ iRacing Native Addon loaded successfully!');
    console.log('Addon exports:', Object.keys(addon));
    
    // Try to connect to iRacing
    console.log('\n📡 Attempting to connect to iRacing shared memory...');
    const connected = addon.connect();
    
    if (!connected) {
        console.log('⚠️  Not connected to iRacing (sim not running or not in session)');
        console.log('This is expected if iRacing is not running.');
        process.exit(0);
    }
    
    console.log('✅ Connected to iRacing!');
    
    // Get status
    const status = addon.getStatus();
    console.log('\n📊 Connection Status:', JSON.stringify(status, null, 2));
    
    // Get session info (YAML)
    const sessionInfo = addon.getSessionInfo();
    if (sessionInfo) {
        console.log('\n📄 Session Info (first 500 chars):', sessionInfo.substring(0, 500));
    }
    
    // Get telemetry
    console.log('\n🏎️  Fetching telemetry frame...');
    const telemetry = addon.getTelemetry();
    
    if (telemetry && telemetry.telemetry) {
        console.log(`\n📈 Telemetry Frame:`);
        console.log(`  - Connected: ${telemetry.connected}`);
        console.log(`  - Tick Count: ${telemetry.tickCount}`);
        console.log(`  - Variable Count: ${telemetry.variableCount}`);
        console.log(`  - Variables available: ${Object.keys(telemetry.telemetry).length}`);
        
        // Show some key variables
        const t = telemetry.telemetry;
        console.log(`\n🔑 Sample Variables:`);
        if (t.LapDistPct !== undefined) console.log(`  - LapDistPct: ${t.LapDistPct}`);
        if (t.Speed !== undefined) console.log(`  - Speed: ${t.Speed} m/s`);
        if (t.RPM !== undefined) console.log(`  - RPM: ${t.RPM}`);
        if (t.Gear !== undefined) console.log(`  - Gear: ${t.Gear}`);
        if (t.Throttle !== undefined) console.log(`  - Throttle: ${(t.Throttle * 100).toFixed(1)}%`);
        if (t.Brake !== undefined) console.log(`  - Brake: ${(t.Brake * 100).toFixed(1)}%`);
        if (t.Lap !== undefined) console.log(`  - Current Lap: ${t.Lap}`);
        
        // Show first 20 variable names
        const varNames = Object.keys(t).slice(0, 20);
        console.log(`\n📋 First 20 Variables: ${varNames.join(', ')}`);
    }
    
    // Cleanup
    addon.disconnect();
    console.log('\n✅ Test complete! Addon is working correctly.');
    
} catch (error) {
    console.error('❌ Error testing addon:', error.message);
    console.error(error.stack);
    process.exit(1);
}
