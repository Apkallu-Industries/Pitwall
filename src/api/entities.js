import { apiClient } from './apiClient';


export const SetupSession = apiClient.entities.SetupSession;

export const TelemetrySession = apiClient.entities.TelemetrySession;

export const SavedConfiguration = apiClient.entities.SavedConfiguration;

export const Leaderboard = apiClient.entities.Leaderboard;

export const DriverScore = apiClient.entities.DriverScore;

export const BinaryFingerprint = apiClient.entities.BinaryFingerprint;

export const SchemaVersion = apiClient.entities.SchemaVersion;

export const HandlingIssueReport = apiClient.entities.HandlingIssueReport;



// auth sdk:
export const User = apiClient.auth;