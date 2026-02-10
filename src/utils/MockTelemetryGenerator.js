/**
 * Mock Telemetry Generator
 * Run this in the browser console to simulate live telemetry with Traction Circle data.
 */
window.simulateTractionCircle = (durationSeconds = 60) => {
  console.log(`Starting mock telemetry simulation for ${durationSeconds}s...`);
  
  const startTime = Date.now();
  const interval = setInterval(() => {
    const elapsed = (Date.now() - startTime) / 1000;
    if (elapsed > durationSeconds) {
      clearInterval(interval);
      console.log("Mock simulation finished.");
      return;
    }

    // Generate sinusoidal G-forces
    // Phase 1: Heavy braking (longitudinal)
    // Phase 2: Cornering (lateral)
    // Phase 3: Acceleration (longitudinal)
    
    let latG = 0;
    let longG = 0;
    
    const cycle = elapsed % 10;
    if (cycle < 3) {
      // Braking zone
      longG = -1.5 - Math.random() * 0.5;
      latG = Math.sin(elapsed * 2) * 0.2;
    } else if (cycle < 6) {
      // Cornering (Trail braking into apex)
      const fade = (cycle - 3) / 3;
      longG = -1.5 * (1 - fade);
      latG = 1.8 * fade + (Math.random() - 0.5) * 0.1;
    } else {
      // Exit (Acceleration)
      const gain = (cycle - 6) / 4;
      longG = 1.0 * gain;
      latG = 1.8 * (1 - gain);
    }

    const mockData = {
      speed: 120 + Math.sin(elapsed) * 40,
      rpm: 6000 + Math.random() * 500,
      gear: 3,
      throttle: cycle > 6 ? 100 : 0,
      brake: cycle < 4 ? 100 : 0,
      g: {
        lat: latG,
        long: longG,
        vert: 0
      },
      provenance: {
        source: 'MOCK',
        adapter: 'MockAdapter',
        version: '1.0.0',
        timestamp: Date.now()
      }
    };

    // Dispatch custom event that matches what TelemetryOverlay expects if it were listening directly
    // Or just mock the WebSocket behavior if possible.
    // Since TelemetryOverlay uses new WebSocket directly, we might need a different approach to "inject" data.
    // For now, let's assume we can trigger a message on the existing WS if we had a mock server.
    // ALTERNATIVELY: We can add a "debug mode" to TelemetryOverlay.
    
    window.postMessage({ type: 'MOCK_TELEMETRY', data: mockData }, "*");
  }, 33); // ~30Hz
};
