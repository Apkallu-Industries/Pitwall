import { EventEmitter } from 'events';

export type VarType =
  | 'int'
  | 'float'
  | 'double'
  | 'bool'
  | 'char'
  | 'int[]'
  | 'float[]'
  | 'double[]'
  | 'bool[]'
  | 'char[]';

export type VarHeader = {
  name: string;
  type: VarType;
  count: number;
  offset: number;
  unit: string;
  description?: string;
};

export type TickSnapshot = Record<string, number | boolean | string | number[]>;

export type SessionInfo = string;

export type IRacingClientOptions = {
  tickRateHz?: number;
  timeoutMs?: number;
};

export type IRacingState = {
  connected: boolean;
};

export interface IRacingClient extends EventEmitter {
  start(opts?: IRacingClientOptions): Promise<void>;
  stop(): Promise<void>;

  getVarHeaders(): VarHeader[];
  getTelemetry(name: string): any;
  getAllTelemetry(): TickSnapshot;
  getSessionInfo(): SessionInfo;

  on(event: 'tick', listener: (snapshot: TickSnapshot) => void): this;
  on(event: 'sessionInfo', listener: (yaml: SessionInfo) => void): this;
  on(event: 'stateChange', listener: (state: IRacingState) => void): this;
}

export class IRacingClientImpl extends EventEmitter implements IRacingClient {
  private native: any;
  private opts: Required<IRacingClientOptions> = { tickRateHz: 60, timeoutMs: 60 };
  private polling = false;
  private intervalId: NodeJS.Timeout | null = null;

  constructor(nativeBinding: any) {
    super();
    this.native = nativeBinding;
  }

  async start(opts: IRacingClientOptions = {}): Promise<void> {
    this.opts = { ...this.opts, ...opts } as Required<IRacingClientOptions>;
    if (this.polling) return;
    this.polling = true;
    const intervalMs = Math.max(1, Math.floor(1000 / this.opts.tickRateHz));
    this.intervalId = setInterval(() => {
      try {
        if (!this.native.waitForDataReady(this.opts.timeoutMs)) return;
        const snapshot = this.native.getAllTelemetry();
        this.emit('tick', snapshot);
      } catch (err) {
        this.emit('stateChange', { connected: false });
      }
    }, intervalMs);
  }

  async stop(): Promise<void> {
    this.polling = false;
    if (this.intervalId) clearInterval(this.intervalId);
    this.intervalId = null;
  }

  getVarHeaders(): VarHeader[] {
    return this.native.getVarHeaders();
  }

  getTelemetry(name: string): any {
    return this.native.getTelemetry(name);
  }

  getAllTelemetry(): TickSnapshot {
    return this.native.getAllTelemetry();
  }

  getSessionInfo(): SessionInfo {
    return this.native.getSessionInfo();
  }
}

export function createIRacingClient(nativeBinding: any): IRacingClient {
  return new IRacingClientImpl(nativeBinding);
}
