// Test the client.cjs wrapper
const { createIRacingClient } = require('../client.cjs');

console.log('✅ Client module loaded successfully');

try {
  const client = createIRacingClient({ tickRateHz: 60 });
  console.log('✅ Client instance created');
  
  client.on('stateChange', (state) => {
    console.log('📡 State change:', state);
  });
  
  client.on('tick', (telemetry) => {
    console.log('🏎️  Telemetry tick:', {
      LapDistPct: telemetry.LapDistPct,
      Speed: telemetry.Speed,
      RPM: telemetry.RPM,
      Gear: telemetry.Gear,
      Lap: telemetry.Lap
    });
  });
  
  client.on('sessionInfo', (info) => {
    console.log('📄 Session info updated (length:', info.length, 'bytes)');
  });
  
  console.log('Starting client...');
  client.start().then(() => {
    console.log('✅ Client started, polling for telemetry...');
    
    // Run for 5 seconds then stop
    setTimeout(() => {
      console.log('Stopping client...');
      client.stop().then(() => {
        console.log('✅ Client stopped');
        process.exit(0);
      });
    }, 5000);
  });
  
} catch (error) {
  console.error('❌ Error:', error.message);
  console.error(error.stack);
  process.exit(1);
}
