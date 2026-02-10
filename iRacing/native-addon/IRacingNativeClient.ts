import { EventEmitter } from 'events';

// Complete type definitions for iRacing telemetry
export interface IRacingTelemetryFrame {
  connected: boolean;
  error?: string;
  tickCount?: number;
  timestamp?: number;
  variableCount?: number;
  telemetry?: {
    // Core telemetry variables
    LapDistPct?: number;
    Speed?: number;
    RPM?: number;
    Gear?: number;
    Throttle?: number;
    Brake?: number;
    Clutch?: number;
    SteeringWheelAngle?: number;
    
    // Position and timing
    Lap?: number;
    LapCurrentLapTime?: number;
    LapLastLapTime?: number;
    LapBestLapTime?: number;
    SessionTime?: number;
    SessionTimeRemain?: number;
    
    // Track and session data
    TrackTemp?: number;
    AirTemp?: number;
    WeatherType?: number;
    Skies?: number;
    
    // Car dynamics
    VelocityX?: number;
    VelocityY?: number;
    VelocityZ?: number;
    YawRate?: number;
    Pitch?: number;
    Roll?: number;
    PitchRate?: number;
    RollRate?: number;
    
    // Tire data (arrays with 4 elements for each wheel)
    TirePressure?: number[];
    TireTemp?: number[];
    
    // Fuel data
    FuelLevel?: number;
    FuelLevelPct?: number;
    
    // Session flags
    SessionFlags?: number;
    
    // All other dynamic variables exposed by iRacing SDK
    [key: string]: any;
  };
}

export interface IRacingStatus {
  connected: boolean;
  info: string;
  error?: string;
  status?: number;
  statusFlags?: {
    connected: boolean;
    stSimActive: boolean;
    stCarActive: boolean;
    stPaused: boolean;
    stInGarage: boolean;
    stReplayActive: boolean;
  };
  version?: number;
  tickRate?: number;
  sessionInfoUpdate?: number;
  sessionInfoLen?: number;
  variableCount?: number;
  bufferCount?: number;
}

// Type definitions for the native addon
interface INativeAddon {
  connect(): boolean;
  disconnect(): void;
  isConnected(): boolean;
  getTelemetry(): IRacingTelemetryFrame;
  getSessionInfo(): string;
  getStatus(): IRacingStatus;
}

// TypeScript wrapper for the native iRacing addon
export class IRacingNativeClient extends EventEmitter {
  private addon: INativeAddon;
  private isPolling = false;
  private pollingInterval?: NodeJS.Timeout;
  private lastTickCount = -1;
  private connectionRetries = 0;
  private maxRetries = 5;

  constructor() {
    super();
    try {
      // Dynamic import of the native addon
      this.addon = require('../build/Release/iracing_native.node');
    } catch (error) {
      throw new Error(`Failed to load iRacing native addon: ${error}`);
    }
  }

  /**
   * Attempt to connect to iRacing shared memory
   * @returns true if successful, false otherwise
   */
  connect(): boolean {
    try {
      const result = this.addon.connect();
      if (result) {
        this.connectionRetries = 0;
        this.emit('connected');
      }
      return result;
    } catch (error) {
      this.emit('error', error);
      return false;
    }
  }

  /**
   * Disconnect from iRacing and stop polling
   */
  disconnect(): void {
    this.stopPolling();
    try {
      this.addon.disconnect();
      this.emit('disconnected');
    } catch (error) {
      this.emit('error', error);
    }
  }

  /**
   * Check if currently connected to iRacing
   */
  isConnected(): boolean {
    try {
      return this.addon.isConnected();
    } catch (error) {
      this.emit('error', error);
      return false;
    }
  }

  /**
   * Get the latest telemetry frame from iRacing
   */
  getTelemetry(): IRacingTelemetryFrame {
    try {
      return this.addon.getTelemetry();
    } catch (error) {
      this.emit('error', error);
      return { connected: false, error: `Failed to get telemetry: ${error}` };
    }
  }

  /**
   * Get session information (YAML format)
   */
  getSessionInfo(): string {
    try {
      return this.addon.getSessionInfo();
    } catch (error) {
      this.emit('error', error);
      return '';
    }
  }

  /**
   * Get detailed connection and system status
   */
  getStatus(): IRacingStatus {
    try {
      return this.addon.getStatus();
    } catch (error) {
      this.emit('error', error);
      return { connected: false, info: 'Status unavailable', error: `${error}` };
    }
  }

  /**
   * Start polling for telemetry data
   * @param intervalMs Polling interval in milliseconds (default: 16ms ≈ 60 FPS)
   * @param autoReconnect Whether to attempt reconnection on failure
   */
  startPolling(intervalMs = 16, autoReconnect = true): void {
    if (this.isPolling) return;
    
    this.isPolling = true;
    this.pollingInterval = setInterval(() => {
      try {
        if (!this.addon.isConnected()) {
          if (autoReconnect && this.connectionRetries < this.maxRetries) {
            this.connectionRetries++;
            if (this.connect()) {
              this.emit('reconnected', this.connectionRetries);
            }
          }
          return;
        }
        
        const telemetryFrame = this.addon.getTelemetry();
        
        if (telemetryFrame.error) {
          this.emit('telemetryError', telemetryFrame.error);
          return;
        }
        
        // Only emit if we have new data
        const currentTick = telemetryFrame.tickCount || 0;
        if (currentTick > this.lastTickCount) {
          this.lastTickCount = currentTick;
          this.emit('telemetry', telemetryFrame);
          
          // Emit specific events for common data points
          if (telemetryFrame.telemetry) {
            const t = telemetryFrame.telemetry;
            
            if (t.Lap !== undefined) {
              this.emit('lapChange', t.Lap);
            }
            
            if (t.LapCurrentLapTime !== undefined) {
              this.emit('lapTime', t.LapCurrentLapTime);
            }
            
            if (t.SessionFlags !== undefined) {
              this.emit('sessionFlags', t.SessionFlags);
            }
          }
        }
      } catch (error) {
        this.emit('error', error);
      }
    }, intervalMs);

    this.emit('pollingStarted', intervalMs);
  }

  /**
   * Stop telemetry polling
   */
  stopPolling(): void {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = undefined;
      this.emit('pollingStopped');
    }
    this.isPolling = false;
  }

  /**
   * Get a specific telemetry variable by name
   * @param variableName The name of the variable to retrieve
   */
  getVariable(variableName: string): any {
    const frame = this.getTelemetry();
    return frame.telemetry?.[variableName];
  }

  /**
   * Check if iRacing is currently running a session
   */
  isSessionActive(): boolean {
    const status = this.getStatus();
    return status.statusFlags?.stSimActive || false;
  }

  /**
   * Check if the car is currently on track
   */
  isCarOnTrack(): boolean {
    const status = this.getStatus();
    return status.statusFlags?.stCarActive || false;
  }

  /**
   * Get a summary of current connection info
   */
  getConnectionSummary(): string {
    const status = this.getStatus();
    const frame = this.getTelemetry();
    
    return `Connected: ${status.connected} | ` +
           `Variables: ${status.variableCount || 0} | ` +
           `Tick: ${frame.tickCount || 0} | ` +
           `Version: ${status.version || 'Unknown'}`;
  }
}