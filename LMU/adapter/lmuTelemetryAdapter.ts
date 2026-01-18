/**
 * @file lmuTelemetryAdapter.ts
 * @description LMU (Le Mans Ultimate) telemetry adapter.
 * Normalizes LMU REST API data into universal telemetry format.
 * 
 * @author Apkallu Industries
 * @created 2025-01-03
 */

import type {
  TelemetryAdapter,
  NormalizedTelemetry,
  GameType,
  AdapterCapabilities,
  SectorTimes,
  FuelData,
  TyreTelemetry,
  PitState,
  SessionInfo,
  DriverInfo,
  LapData,
  VehicleData,
  FlagState,
  WeatherData,
} from '../telemetryAdapter';
import { resolveLMUCar } from '../../data/lmu-car-registry';

export class LMUTelemetryAdapter implements TelemetryAdapter {
  readonly gameType: GameType = 'lmu';
  private lastTelemetry: any = null;
  private lastUpdate: number = 0;
  private connected: boolean = false;
  private pollingInterval: NodeJS.Timeout | null = null;
  
  /**
   * Start polling LMU REST API
   * Default: 33ms = 30 Hz (industry standard for telemetry analysis)
   * Alternative: 16ms = 60 Hz (ultra high-fidelity for detailed corner analysis)
   */
  startPolling(interval: number = 33): void {
    if (this.pollingInterval) return; // Already polling
    
    this.pollingInterval = setInterval(() => {
      void this.fetchTelemetry();
    }, interval);
    
    // Fetch immediately
    void this.fetchTelemetry();
  }
  
  /**
   * Stop polling LMU REST API
   */
  stopPolling(): void {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }
  }
  
  /**
   * Fetch telemetry from LMU REST API
   * In dev: Uses Vite proxy (/api/lmu) to avoid CORS
   * In production: Direct connection (Electron has no CORS restrictions)
   */
  private async fetchTelemetry(): Promise<void> {
    // Use Vite dev proxy if in browser, direct connection if in Electron
    const isDev = window.location.port === '3000' || window.location.port === '5173';
    const url = isDev 
      ? '/api/lmu/standings'  // Proxied through Vite dev server (no CORS issues)
      : 'http://localhost:6397/rest/watch/standings';  // Direct for Electron
    
    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
      });
      
      if (!response.ok) {
        this.connected = false;
        return;
      }
      
      const data = await response.json();
      this.lastTelemetry = data;
      this.lastUpdate = Date.now();
      this.connected = true;
    } catch {
      this.connected = false;
      // Silently fail - connection will retry on next poll
    }
  }
  
  /**
   * Get current normalized telemetry
   */
  getCurrent(): NormalizedTelemetry | null {
    return this.normalize(this.lastTelemetry);
  }
  
  /**
   * Normalize LMU REST API data
   */
  normalize(rawTelemetry: any): NormalizedTelemetry | null {
    if (!rawTelemetry) {
      return null;
    }
    
    this.lastTelemetry = rawTelemetry;
    this.connected = true;
    
    // LMU REST API returns an array of drivers, find the player
    const drivers = Array.isArray(rawTelemetry) ? rawTelemetry : [rawTelemetry];
    const player = drivers.find((d: any) => d.player === true);
    
    if (!player) {
      console.warn('[LMU Adapter] No player found in telemetry data');
      return null;
    }
    
    // Session info - extract from player data (LMU REST API doesn't have separate session object)
    const sessionInfo: SessionInfo = {
      sessionType: this.mapSessionType(player.sessionType || 'Unknown'),
      timeRemaining: player.sessionTimeRemaining,
      lapsRemaining: player.sessionLapsRemaining,
      totalLaps: player.sessionTotalLaps,
      sessionTime: player.sessionTime,
      trackName: player.trackName || 'Unknown Track',
      trackConfig: player.trackConfig,
      trackLength: player.trackLength,
    };
    
    // Driver info - resolve car from registry for accurate naming
    const resolvedCar = resolveLMUCar(player.vehicleName || '');
    const driverInfo: DriverInfo = {
      name: player.driverName || 'Unknown Driver',
      carClass: resolvedCar?.class || player.className || 'Unknown Class',
      carModel: resolvedCar?.displayName || player.vehicleName || 'Unknown Car',
      carNumber: String(player.number || ''),
      teamName: player.teamName,
    };
    
    // Lap data - map LMU fields
    const lapData: LapData = {
      currentLap: player.lapsCompleted || 0,
      lastLapTime: player.lastLapTime,
      bestLapTime: player.bestLapTime,
      currentLapTime: player.currentLapTime,
      lapDistance: player.trackPct || 0, // 0.0 to 1.0
      distanceMeters: player.distanceMeters,
      position: player.position || 0,
      classPosition: player.classPosition || player.position,
    };
    
    // Vehicle data - convert from LMU units
    const speed = Array.isArray(player.carVelocity) && player.carVelocity.length > 0
      ? Math.sqrt(player.carVelocity[0]**2 + player.carVelocity[1]**2 + player.carVelocity[2]**2) * 3.6 // m/s to km/h
      : 0;
      
    const vehicleData: VehicleData = {
      speed: speed,
      rpm: player.engineRPM || 0,
      gear: player.gear || 0,
      maxRpm: player.engineMaxRPM,
      throttle: player.throttle || 0,
      brake: player.brake || 0,
      clutch: player.clutch || 0,
      steering: player.steering || 0,
    };
    
    // Fuel data
    const fuelData: FuelData = {
      currentLitres: player.fuel || 0,
      capacityLitres: player.fuelCapacity || 1,
      fraction: player.fuelFraction ?? ((player.fuel / player.fuelCapacity) || 0),
      lapsRemaining: player.fuelLapsRemaining,
      avgConsumptionPerLap: player.fuelUsedLastLap,
    };
    
    // Pit state
    const pitState: PitState = {
      inPits: player.inGarageStall || false,
      inPitLane: player.inPitLane || false,
      pitLimiterOn: player.pitLimiterOn || false,
      pitStopCount: player.numPitstops || 0,
      lastPitLap: player.lastPitLap,
    };
    
    // Flag state
    const flagState: FlagState = {
      flag: this.mapFlag(player.flag || player.flagStatus),
      yellowSectorFlags: player.yellowSectorFlags,
    };
    
    // Weather data
    const weatherData: WeatherData = {
      trackTemp: player.trackTemp || 25,
      airTemp: player.airTemp || 20,
      skies: player.skies || 'Clear',
      rainIntensity: player.rainIntensity,
      trackWetness: player.trackWetness,
    };
    
    // Sector times (if available)
    let sectorTimes: SectorTimes | undefined;
    if (player.sector1Time || player.sector2Time || player.sector3Time) {
      sectorTimes = {
        sector1: player.sector1Time,
        sector2: player.sector2Time,
        sector3: player.sector3Time,
        currentSector: player.currentSector || 1,
        bestSector1: player.bestSector1Time,
        bestSector2: player.bestSector2Time,
        bestSector3: player.bestSector3Time,
      };
    }
    
    // Tyre data (if available)
    let tyreData: TyreTelemetry | undefined;
    if (player.tyrePressure) {
      tyreData = {
        frontLeft: {
          pressure: player.tyrePressure?.frontLeft || 0,
          temperature: player.tyreTemp?.frontLeft || 0,
          wear: player.tyreWear?.frontLeft || 0,
          coreTemp: player.tyreCoreTemp?.frontLeft,
          innerTemp: player.tyreInnerTemp?.frontLeft,
          middleTemp: player.tyreMiddleTemp?.frontLeft,
          outerTemp: player.tyreOuterTemp?.frontLeft,
        },
        frontRight: {
          pressure: player.tyrePressure?.frontRight || 0,
          temperature: player.tyreTemp?.frontRight || 0,
          wear: player.tyreWear?.frontRight || 0,
          coreTemp: player.tyreCoreTemp?.frontRight,
          innerTemp: player.tyreInnerTemp?.frontRight,
          middleTemp: player.tyreMiddleTemp?.frontRight,
          outerTemp: player.tyreOuterTemp?.frontRight,
        },
        rearLeft: {
          pressure: player.tyrePressure?.rearLeft || 0,
          temperature: player.tyreTemp?.rearLeft || 0,
          wear: player.tyreWear?.rearLeft || 0,
          coreTemp: player.tyreCoreTemp?.rearLeft,
          innerTemp: player.tyreInnerTemp?.rearLeft,
          middleTemp: player.tyreMiddleTemp?.rearLeft,
          outerTemp: player.tyreOuterTemp?.rearLeft,
        },
        rearRight: {
          pressure: player.tyrePressure?.rearRight || 0,
          temperature: player.tyreTemp?.rearRight || 0,
          wear: player.tyreWear?.rearRight || 0,
          coreTemp: player.tyreCoreTemp?.rearRight,
          innerTemp: player.tyreInnerTemp?.rearRight,
          middleTemp: player.tyreMiddleTemp?.rearRight,
          outerTemp: player.tyreOuterTemp?.rearRight,
        },
        compound: player.tyreCompound,
        currentLap: player.tyreCurrentLap,
        totalLaps: player.tyreTotalLaps,
      };
    }
    
    return {
      session: sessionInfo,
      driver: driverInfo,
      lap: lapData,
      vehicle: vehicleData,
      fuel: fuelData,
      pit: pitState,
      flags: flagState,
      weather: weatherData,
      sectors: sectorTimes,
      tyres: tyreData,
      // energy & caution not exposed via current LMU standings REST endpoint
      timestamp: Date.now(),
      gameTimestamp: player.gameTimestamp,
    };
  }
  
  /**
   * Check if LMU adapter is available (data flowing)
   */
  isAvailable(): boolean {
    if (!this.lastTelemetry || !this.lastUpdate) return false;
    const age = Date.now() - this.lastUpdate;
    return this.connected && age < 5000; // Consider stale after 5 seconds
  }
  
  /**
   * Get LMU adapter capabilities
   */
  getCapabilities(): AdapterCapabilities {
    return {
      hasSectorTimes: true,
      hasTyreData: true, // When tyre endpoints are found
      hasDamageData: false, // Not yet mapped
      hasWeatherData: true,
      hasFuelData: true,
      hasPitData: true,
      hasIRating: false,
      hasClassPositions: true,
      hasHybridData: false,
      hasBrakeBias: false,
      hasAeroData: false,
      hasCautionLogic: false,
    };
  }
  
  /**
   * Map LMU session type to normalized format
   */
  private mapSessionType(type: string | undefined): SessionInfo['sessionType'] {
    if (!type) return 'Unknown';
    const normalized = type.toLowerCase();
    if (normalized.includes('practice')) return 'Practice';
    if (normalized.includes('qualify')) return 'Qualifying';
    if (normalized.includes('race')) return 'Race';
    if (normalized.includes('warmup')) return 'Warmup';
    if (normalized.includes('test')) return 'Test';
    return 'Unknown';
  }
  
  /**
   * Map LMU flag to normalized format
   */
  private mapFlag(flag: string | undefined): FlagState['flag'] {
    if (!flag) return 'UNKNOWN';
    const normalized = flag.toUpperCase();
    if (normalized.includes('GREEN')) return 'GREEN';
    if (normalized.includes('YELLOW')) return 'YELLOW';
    if (normalized.includes('BLUE')) return 'BLUE';
    if (normalized.includes('WHITE')) return 'WHITE';
    if (normalized.includes('CHECKERED') || normalized.includes('CHEQUERED')) return 'CHECKERED';
    if (normalized.includes('BLACK')) return 'BLACK';
    if (normalized.includes('RED')) return 'RED';
    return 'UNKNOWN';
  }
}

// Create singleton instance
export const lmuAdapter = new LMUTelemetryAdapter();
