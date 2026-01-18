# The Composer's Conservatory: A Guide to the Plugin Architecture

Welcome, composer. This guide is your masterclass in the Telemetry Symphony's architecture. Understanding this score will allow you to add your own instruments, write new movements, and contribute to the harmony of the project.

## The Flow of Music (Data Flow)

The symphony is performed in a continuous loop, from the racetrack to the driver's eyes and back again.

1.  **The Source (iRacing)**: The performance begins in the iRacing simulator, which produces a constant stream of telemetry data.
2.  **The Conductor (`server.js`)**: Our `server.js` file, using the `iracing-sdk-js` library, listens to this stream. It is the conductor, keeping time and cueing the other sections.
3.  **The Rhythm Section (`hooks/`)**: Live data is sent via WebSocket to the frontend, where our custom React hooks (`useTelemetryHistory`, `useDriverFingerprint`, etc.) begin to interpret it. They don't just count the beats; they feel the rhythm, identifying events, patterns, and style. This is where raw data is transformed into musical phrases (events, fingerprints, personas).
4.  **The Melody (`components/`)**: The results of the rhythm section's analysis are passed as props to our React components. These components are the melody—they don't think, they *sing*. They take the structured data and visualize it, creating the charts, graphs, and overlays that tell the story.
5.  **The Bass (`db.js`)**: Throughout the performance, key moments—session summaries, setup evolutions, driver growth snapshots—are passed back to the backend via API calls (`routes.js`) and recorded by our database module (`db.js`). This is the bass section, providing a deep, persistent foundation that gives the symphony memory.

## Composing a New Instrument (Creating a Plugin)

A "plugin" in our symphony is a self-contained piece of analysis and visualization. It typically consists of a **custom hook** (the rhythm) and a **component** (the melody).

Let's imagine we want to create a "Brake Lock-up Detector."

### Step 1: Write the Rhythm (`useBrakeLockupDetector.ts`)

This is your analysis engine. It should be a custom hook that takes in the raw data it needs and outputs structured insight.

```typescript
// hooks/useBrakeLockupDetector.ts
import { useState, useEffect } from 'react';
import { LiveTelemetryData } from '../types';

export interface BrakeLockupEvent {
  timestamp: number;
  lap: number;
  wheel: 'LF' | 'RF' | 'LR' | 'RR';
  duration: number; // ms
}

// This hook listens to telemetry and detects brake lock-ups.
export const useBrakeLockupDetector = (liveTelemetry: LiveTelemetryData | null): BrakeLockupEvent[] => {
  const [lockups, setLockups] = useState<BrakeLockupEvent[]>([]);
  
  useEffect(() => {
    if (!liveTelemetry) return;
    
    // FAKE LOGIC: A real implementation would look for wheel speed being near zero
    // while vehicle speed is high and brake pressure is applied.
    const isLocking = liveTelemetry.Brake > 0.9 && liveTelemetry.Speed > 20 && liveTelemetry.LFrpm < 50;

    if (isLocking) {
      // In a real hook, you'd manage the start/end time of the lockup event.
      // For this example, we'll just add a new event on detection.
      const newLockup: BrakeLockupEvent = {
        timestamp: Date.now(),
        lap: liveTelemetry.Lap,
        wheel: 'LF',
        duration: 100 // placeholder
      };
      setLockups(prev => [newLockup, ...prev].slice(0, 10));
    }
  }, [liveTelemetry]);

  return lockups;
};
```

### Step 2: Write the Melody (`BrakeLockupDisplay.tsx`)

This is your display component. It should be "declarative"—it receives data as props and renders UI. It should not contain complex logic.

```typescript
// components/BrakeLockupDisplay.tsx
import React from 'react';
import { BrakeLockupEvent } from '../hooks/useBrakeLockupDetector';

interface Props {
  lockups: BrakeLockupEvent[];
}

export const BrakeLockupDisplay: React.FC<Props> = ({ lockups }) => {
  if (lockups.length === 0) return null;

  return (
    <div className="bg-red-900/50 p-4 rounded-lg border border-red-500">
      <h3 className="font-orbitron text-red-300">Brake Lock-up Detected!</h3>
      <ul>
        {lockups.map(event => (
          <li key={event.timestamp}>
            Lap {event.lap}: {event.wheel} locked for {event.duration}ms
          </li>
        ))}
      </ul>
    </div>
  );
};
```

### Step 3: Join the Orchestra (`TelemetryPage.tsx`)

Finally, integrate your new hook and component into the main performance.

```typescript
// pages/TelemetryPage.tsx

// 1. Import your new creations
import { useBrakeLockupDetector } from '../hooks/useBrakeLockupDetector';
import { BrakeLockupDisplay } from '../components/BrakeLockupDisplay';

// ... inside the TelemetryPage component

// 2. Call your hook with the live data source
const brakeLockups = useBrakeLockupDetector(liveTelemetry);

// 3. Render your component in the desired location
return (
  <div className="w-full animate-fade-in space-y-6">
    {/* ... other components ... */}
    
    <BrakeLockupDisplay lockups={brakeLockups} />
    
    <LiveTelemetry
      liveTelemetry={liveTelemetry}
      sessionType={sessionType}
    />
    
    {/* ... other components ... */}
  </div>
);
```

By following this pattern, you create a modular, testable, and harmonious addition to the symphony. Your new instrument plays its part without interfering with the others, conducted by the flow of data from the main application.