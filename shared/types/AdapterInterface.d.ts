/**
 * Telemetry Adapter Interface
 * 
 * Every game-specific telemetry adapter must implement this interface
 * to ensure compatibility with the Cathedral Loop.
 */

export interface ITelemetryAdapter {
  /**
   * Start the telemetry ingestion (e.g. open shared memory, start UDP listener)
   * @returns Promise<boolean> - True if successfully started
   */
  start(): Promise<boolean>;

  /**
   * Stop the telemetry ingestion
   */
  stop(): void;

  /**
   * Check if the adapter is currently running
   */
  isRunning: boolean;

  /**
   * The game identifier (e.g. 'iracing', 'acc', 'pmr')
   */
  game: string;

  /**
   * Optional: Emit specialized game events (SessionInfo, Connected, etc.)
   */
  on(event: string, callback: (...args: any[]) => void): void;
}
