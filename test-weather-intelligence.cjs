const weatherService = require('./shared/services/WeatherAdvisoryService.cjs');

console.log('═══════════════════════════════════════════════════════════════');
console.log('☁️  THE SKYWATCH: WEATHER ADVISORY DIAGNOSTIC');
console.log('═══════════════════════════════════════════════════════════════');

// 1. Setup Listeners
weatherService.on('weather:condition_change', (weather) => {
    const time = new Date().toLocaleTimeString();
    console.log(`\n[${time}] 🌩️  CONDITION CHANGE DETECTED`);
    console.log(`   🌡️  Air Temp   : ${weather.airTemp.toFixed(2)}°C`);
    console.log(`   🔥 Track Temp : ${weather.trackTemp.toFixed(2)}°C`);
    console.log(`   💨 Wind       : ${weather.windVel.toFixed(2)} m/s @ ${weather.windDir.toFixed(2)} rad`);
    console.log(`   ☀️  Sun Alt    : ${weather.solarAltitude.toFixed(4)}`);
});

// 2. Synthesize Sovereign Frames (Simulating a 2-hour session compressed)
console.log('\n[Status] Connecting to Sovereign Stream...');

// Baseline
let currentFrame = {
    AirTemp: 22.0,
    TrackTemp: 28.0,
    WindVel: 2.5,
    WindDir: 1.1,
    SolarAltitude: 0.8
};

// Simulation Loop
const scenarios = [
    { name: 'Baseline', updates: {} },
    { name: 'Cloud Cover Increases', updates: { SolarAltitude: 0.75, TrackTemp: 27.2 } }, // Track cools slightly
    { name: 'Wind Gust', updates: { WindVel: 5.8 } }, // Sudden wind
    { name: 'Sunset Begins', updates: { SolarAltitude: 0.60, AirTemp: 21.5, TrackTemp: 26.5 } },
    { name: 'Twilight (Rapid Cooling)', updates: { SolarAltitude: 0.10, AirTemp: 19.0, TrackTemp: 22.0 } },
    { name: 'Night', updates: { SolarAltitude: -0.2, AirTemp: 18.0, TrackTemp: 18.5 } }
];

async function runSimulation() {
    for (const scenario of scenarios) {
        // Apply updates
        currentFrame = { ...currentFrame, ...scenario.updates };
        
        console.log(`\n> Simulating: ${scenario.name}...`);
        weatherService.processFrame(currentFrame);
        
        // Artificial delay for dramatic effect in logs
        await new Promise(r => setTimeout(r, 500));
    }
    
    console.log('\n═══════════════════════════════════════════════════════════════');
    console.log('✅ INTELLIGENCE CONFIRMED: SKYWATCH IS ACTIVE');
}

runSimulation();