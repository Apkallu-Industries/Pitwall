export interface HandshakePayload {
    gameId: string;
    displayName: string;
    version: string;
    heartbeatIntervalMs: number;
    capabilities: {
        telemetry: boolean;
        aiCoaching: boolean;
        voice: boolean;
    };
    ready: boolean;
}
