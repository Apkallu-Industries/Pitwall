// backend/telemetry/udp/verify-pmr-normalization.js
// Ported to CommonJS

const { decodeRaceInfo, decodeParticipant, decodeTelemetryPacket, UDPPacketType } = require('./pmr-parser.cjs');
const { normalizePMRTelemetry } = require('./pmr-normalize.cjs');
const fs = require('fs');
const path = require('path');

/**
 * MOCK TEST:
 * Verifies that the normalization logic matches DDRE universal schema
 */
function runMockVerification() {
  console.log('🧪 Starting PMR Normalization Verification...');

  // 1. Mock Raw Data
  const mockTelemetry = {
    vehicleId: 1,
    chassis: { forwardSpeed: 27.77, accelerationLS: { x: 0.5, y: -0.1, z: 1.2 } }, // ~100km/h
    drivetrain: { engineRPM: 7500, fuelRemaining: 45.5 },
    input: { gear: 4, accelerator: 1.0, brake: 0, clutch: 0, steering: 0.1 },
    wheels: [
      { pressure: 200, temperatures: { carcass: 85 } },
      { pressure: 200, temperatures: { carcass: 85 } },
      { pressure: 210, temperatures: { carcass: 88 } },
      { pressure: 210, temperatures: { carcass: 88 } }
    ],
    constant: { fuelCapacity: 100, isHybrid: false }
  };

  const mockParticipant = {
    vehicleId: 1,
    isPlayer: true,
    driverName: 'Test Driver',
    vehicleName: 'Porsche 911 GT3 R (992.1) 2023',
    currentLap: 5,
    racePos: 3,
    bestLapTime: 104.5,
    currentSector: 2
  };

  const mockRaceInfo = {
    track: 'Spa-Francorchamps',
    session: 'Qualifying',
    duration: 15,
    isLapCount: false
  };

  // 2. Normalize
  try {
    const normalized = normalizePMRTelemetry(mockTelemetry, mockParticipant, mockRaceInfo);

    // 3. Asset Truths
    console.log('✅ Normalization completed.');
    
    const assertions = [
      { label: 'Game Tag', pass: normalized.game === 'pmr' },
      { label: 'Speed Conversion', pass: Math.round(normalized.vehicle.speed) === 100 },
      { label: 'RPM Mapping', pass: normalized.vehicle.rpm === 7500 },
      { label: 'Lap Mapping', pass: normalized.lap.current === 5 },
      { label: 'Car Matching', pass: normalized.driver.carModel === 'Porsche 911 GT3 R (992.1) 2023' },
      { label: 'Fuel Fraction', pass: normalized.fuel.fraction === 0.455 },
      { label: 'G-Force Lat', pass: normalized.g.lat === 0.5 },
      { label: 'Tire Data', pass: normalized.tires && normalized.tires.frontLeft.pressure === 200 }
    ];

    let allPass = true;
    assertions.forEach(a => {
      console.log(`${a.pass ? '  ✔️' : '  ❌'} ${a.label}`);
      if (!a.pass) allPass = false;
    });

    if (allPass) {
      console.log('\n🏆 ALL SYSTEMS NOMINAL. PMR Normalization is Cathedral-compliant.');
    } else {
      console.error('\n⚠️ VERIFICATION FAILED. Check logic in pmr-normalize.cjs');
      process.exit(1);
    }

  } catch (err) {
    console.error('💥 CRITICAL ERROR DURING VERIFICATION:', err);
    process.exit(1);
  }
}

runMockVerification();
