export interface HandshakePayload {
    gameId: string;
    displayName: string;
    capabilities: {
        telemetry: boolean;
        aiCoaching: boolean;
        voice: boolean;
    };
    ready: boolean;
}
