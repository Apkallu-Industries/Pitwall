import { apiClient } from './apiClient';

// Function slugs contain dashes, which aren't valid JS identifiers.
// Export them via an object map, plus a few convenient camelCase aliases.

export const functions = {
  acTelemetryParser: apiClient.functions['ac-telemetry-parser'],
  acevoReadMemory: apiClient.functions['acevo-read-memory'],
  elevenlabsTts: apiClient.functions['elevenlabs-tts'],
  parseIdSchema: apiClient.functions['parse-id-schema'],
  parseTelemetry: apiClient.functions['parse-telemetry'],
  steamAuthCallback: apiClient.functions['steam-auth-callback'],
  steamAuthInit: apiClient.functions['steam-auth-init'],
  steamGetAchievements: apiClient.functions['steam-get-achievements'],
  steamGetCurrentGame: apiClient.functions['steam-get-current-game'],
  steamGetGamePaths: apiClient.functions['steam-get-game-paths'],
  steamGetOwnedGames: apiClient.functions['steam-get-owned-games'],
  steamGetPlayerStats: apiClient.functions['steam-get-player-stats'],
  udpTelemetryStream: apiClient.functions['udp-telemetry-stream'],
  parseAcevoSetup: apiClient.functions['parse-acevo-setup'],
  analyzeBinarySetup: apiClient.functions['analyze-binary-setup'],
  generateBinaryFingerprint: apiClient.functions['generate-binary-fingerprint'],
  detectSchemaDrift: apiClient.functions['detect-schema-drift'],
  compareBinarySimilarity: apiClient.functions['compare-binary-similarity'],
  analyzeSetupCorrelations: apiClient.functions['analyze-setup-correlations'],
};

// Named exports for the most common usages.
export const {
  acTelemetryParser,
  acevoReadMemory,
  elevenlabsTts,
  parseIdSchema,
  parseTelemetry,
  steamAuthCallback,
  steamAuthInit,
  steamGetAchievements,
  steamGetCurrentGame,
  steamGetGamePaths,
  steamGetOwnedGames,
  steamGetPlayerStats,
  udpTelemetryStream,
  parseAcevoSetup,
  analyzeBinarySetup,
  generateBinaryFingerprint,
  detectSchemaDrift,
  compareBinarySimilarity,
  analyzeSetupCorrelations,
} = functions;




