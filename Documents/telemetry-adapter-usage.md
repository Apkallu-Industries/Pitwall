# Telemetry Adapter Usage Guide

## Overview

The optimized telemetry adapter system provides high-performance real-time telemetry streaming from racing games to the DDRE desktop application.

## Quick Start

### 1. Start an Adapter

From the renderer process (React UI):

```javascript
import { electronAPI } from '@/lib/electron';

// Start ACC adapter
const result = await electronAPI.adapters.start('ACC');

if (result.success) {
  console.log('ACC adapter started!');
} else {
  console.error('Failed to start adapter:', result.error);
}
```

### 2. Subscribe to Telemetry

```javascript
// Subscribe to real-time telemetry updates
const unsubscribe = electronAPI.telemetry.subscribe((data) => {
  console.log('Telemetry:', data);
  
  // Update UI with telemetry
  setSpeed(data.speed);
  setRpm(data.rpm);
  setGear(data.gear);
});

// Cleanup when component unmounts
return () => unsubscribe();
```

### 3. Check Adapter Status

```javascript
const status = await electronAPI.adapters.status('ACC');

console.log('Adapter running:', status.data.isRunning);
console.log('Packets received:', status.data.performance.metrics.packetsReceived);
console.log('Drop rate:', status.data.performance.rates.dropRate);
```

## Available Games

- **ACC** (Assetto Corsa Competizione) - Port 3025 (UDP), 3021 (WS)
- **PMR** (Project Motor Racing) - Coming soon
- **LMU** (Le Mans Ultimate) - Coming soon

## Telemetry Data Format

All adapters normalize to a unified format:

```javascript
{
  // Metadata
  game: 'ACC',
  timestamp: 1703462400000,
  sessionId: 'session_123',
  lapNumber: 5,
  lapDistPct: 0.45, // 0.0-1.0 (lap progress)
  
  // Motion
  speed: 245.5,     // km/h
  rpm: 7500,        // RPM
  gear: 4,          // Current gear
  
  // Inputs
  throttle: 0.95,   // 0.0-1.0
  brake: 0.0,       // 0.0-1.0
  steering: -0.15,  // -1.0 to 1.0
  clutch: 0.0,      // 0.0-1.0
  
  // Physics
  gForceLat: -1.2,  // Lateral G-force
  gForceLong: 0.8,  // Longitudinal G-force
  gForceVert: -0.5, // Vertical G-force
  
  // Position (if available)
  positionX: 1234.5,
  positionY: 56.7,
  positionZ: -890.1,
  
  // Car state
  fuelLevel: 45.2,  // Liters
  waterTemp: 85.0,  // °C
  oilTemp: 95.0,    // °C
  
  // Tires
  tirePressureFL: 27.5, // PSI
  tirePressureFR: 27.3,
  tirePressureRL: 26.8,
  tirePressureRR: 26.9,
  tireTempFL: 85.0,     // °C
  tireTempFR: 86.0,
  tireTempRL: 82.0,
  tireTempRR: 83.0,
  
  // Game-specific data (varies by game)
  gameData: {
    brakeBias: 52.5,
    tc: 3,
    abs: 2,
    // ... other game-specific fields
  },
  
  // Calibrated values (if available)
  calibrated: {
    carName: 'McLaren 720S GT3',
    carClass: 'GT3',
    rpmPercent: 0.85,
    steeringPercent: 0.42,
    brakeBiasDisplay: 55.5
  }
}
```

## API Reference

### Adapter Control

```javascript
// Start adapter
await electronAPI.adapters.start(game)

// Stop adapter
await electronAPI.adapters.stop(game)

// Get adapter status
await electronAPI.adapters.status(game)

// List all registered adapters
await electronAPI.adapters.list()

// Get stats for all adapters
await electronAPI.adapters.statsAll()

// Start all adapters
await electronAPI.adapters.startAll()

// Stop all adapters
await electronAPI.adapters.stopAll()
```

### Telemetry Subscription

```javascript
// Subscribe to telemetry updates
const unsubscribe = electronAPI.telemetry.subscribe((data) => {
  // Handle telemetry data
});

// Unsubscribe
unsubscribe();
```

### Database Queries

```javascript
// Get telemetry samples
const result = await electronAPI.telemetry.get({
  sessionId: 'session_123',
  lapNumber: 5
});

// Insert telemetry (usually done by adapter)
await electronAPI.telemetry.insert(telemetryData);
```

## Performance Metrics

The adapter system tracks comprehensive performance metrics:

```javascript
const stats = await electronAPI.adapters.status('ACC');

console.log(stats.data.performance);
// {
//   metrics: {
//     packetsReceived: 12500,
//     packetsProcessed: 12450,
//     packetsDropped: 50,
//     dbWrites: 125,
//     wsMessages: 375,
//     errors: 0
//   },
//   rates: {
//     packetsPerSec: 62.5,
//     dbWritesPerSec: 0.625,
//     wsMessagesPerSec: 1.875,
//     dropRate: 0.4
//   },
//   timings: {
//     udpParse: { avg: 0.15, p50: 0.12, p95: 0.25, p99: 0.35 },
//     normalize: { avg: 0.08, p50: 0.06, p95: 0.15, p99: 0.22 },
//     dbWrite: { avg: 1.2, p50: 0.9, p95: 2.5, p99: 4.0 },
//     wsBroadcast: { avg: 0.05, p50: 0.03, p95: 0.10, p99: 0.15 }
//   }
// }
```

## WebSocket Connection (External Clients)

External clients can connect directly to the adapter's WebSocket server:

```javascript
// Connect to ACC adapter WebSocket
const ws = new WebSocket('ws://localhost:3021');

ws.onmessage = (event) => {
  const message = JSON.parse(event.data);
  
  if (message.type === 'telemetry') {
    console.log('Telemetry:', message.data);
  }
};
```

## Configuration

Adapter ports can be configured via environment variables:

```env
# ACC Adapter
ACC_UDP_PORT=3025
ACC_WS_PORT=3021

# PMR Adapter (future)
PMR_UDP_PORT=7576
PMR_WS_PORT=3031

# LMU Adapter (future)
LMU_UDP_PORT=3030
LMU_WS_PORT=3032
```

## Troubleshooting

### No Telemetry Data

1. Check adapter is running: `await electronAPI.adapters.status('ACC')`
2. Verify game is sending UDP packets to correct port
3. Check firewall settings
4. Review adapter logs in DevTools console

### High Drop Rate

1. Check buffer utilization in stats
2. Increase buffer size in adapter config
3. Reduce database write frequency
4. Check system resources (CPU, memory)

### Database Not Saving

1. Verify MongoDB is running
2. Check database connection status
3. Review database error logs
4. Ensure repositories are properly injected

## Best Practices

1. **Subscribe Once**: Create telemetry subscription in component mount, unsubscribe on unmount
2. **Throttle UI Updates**: UI already throttled to 30Hz, but consider additional throttling for heavy components
3. **Use Stats**: Monitor adapter stats to detect performance issues
4. **Graceful Shutdown**: Always stop adapters before app quit
5. **Error Handling**: Always check `result.success` when calling adapter APIs

## Example: Live Telemetry Dashboard

```javascript
import React, { useState, useEffect } from 'react';
import { electronAPI } from '@/lib/electron';

function TelemetryDashboard() {
  const [telemetry, setTelemetry] = useState(null);
  const [adapterStatus, setAdapterStatus] = useState(null);

  useEffect(() => {
    // Start adapter
    electronAPI.adapters.start('ACC');

    // Subscribe to telemetry
    const unsubscribe = electronAPI.telemetry.subscribe((data) => {
      setTelemetry(data);
    });

    // Poll adapter status
    const statusInterval = setInterval(async () => {
      const status = await electronAPI.adapters.status('ACC');
      setAdapterStatus(status.data);
    }, 1000);

    // Cleanup
    return () => {
      unsubscribe();
      clearInterval(statusInterval);
      electronAPI.adapters.stop('ACC');
    };
  }, []);

  return (
    <div>
      <h2>Live Telemetry</h2>
      {telemetry && (
        <div>
          <div>Speed: {telemetry.speed.toFixed(1)} km/h</div>
          <div>RPM: {telemetry.rpm}</div>
          <div>Gear: {telemetry.gear}</div>
          <div>Throttle: {(telemetry.throttle * 100).toFixed(0)}%</div>
          <div>Brake: {(telemetry.brake * 100).toFixed(0)}%</div>
        </div>
      )}
      
      {adapterStatus && (
        <div>
          <h3>Adapter Status</h3>
          <div>Running: {adapterStatus.isRunning ? 'Yes' : 'No'}</div>
          <div>Packets/sec: {adapterStatus.performance.rates.packetsPerSec.toFixed(1)}</div>
          <div>Drop Rate: {adapterStatus.performance.rates.dropRate.toFixed(2)}%</div>
        </div>
      )}
    </div>
  );
}

export default TelemetryDashboard;
```
