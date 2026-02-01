// Type definitions for iRacing session management
export interface CornerPerformance {
  lapNumber: number;
  cornerName: string;
  type: string;
  entrySpeed: number;
  minSpeed: number;
  exitSpeed: number;
  exitThrottleApplication: number;
}

export interface CornerScorecardItem {
  cornerName: string;
  type: string;
  lapCount: number;
  avgEntrySpeed: number;
  avgMinSpeed: number;
  bestMinSpeed: number;
  minSpeedStdDev: number;
  avgExitThrottle: number;
  score: number;
  feedback: string;
}

export interface TelemetryEvent {
  id: string;
  timestamp: number;
  lapNumber: number;
  channel: string;
  label: string;
  status: 'high' | 'critical';
  duration: number;
  peakValue: number;
  message: string;
}

export interface PersonaTimelineEntry {
  lapNumber: number;
  timestamp: number;
  fingerprint: DriverFingerprint;
  transition?: string;
}

export interface CoachingTip {
  id: string;
  lapNumber: number;
  timestamp: number;
  severity: 'info' | 'warning' | 'critical';
  message: string;
  channel?: string;
}

export interface PersonaTransitionEvent {
  lapNumber: number;
  fromPersona: string;
  toPersona: string;
  trigger: string;
  timestamp: number;
}

export interface DriverFingerprint {
  aggression: number;
  smoothness: number;
  consistency: number;
  mechanicalSympathy: number;
  overdriving: number;
  persona: string;
}

export interface SessionSummary {
  id: string;
  date: string;
  car: string;
  track: string;
  totalLaps: number;
  overallFingerprint: DriverFingerprint | null;
  insightSummary: string[];
  lapSummaries: LapSummary[];
  cornerScorecard: CornerScorecardItem[];
  bestLapTime?: number;
  averageLapTime?: number;
}

export interface LapSummary {
  lapNumber: number;
  lapTime: number;
  persona: string;
  fingerprint: DriverFingerprint;
  triggeredTips: CoachingTip[];
  transition?: PersonaTransitionEvent;
  cornerPerformances: CornerPerformance[];
}

export interface LiveTelemetryData {
  sessionTime: number;
  lapNumber: number;
  speed: number;
  throttle: number;
  brake: number;
}

export interface LapRow {
  lapNumber: number;
  lapTime: number;
}

export interface DriverSkill {
  level: string;
  rating: number;
}

export interface SessionOverlay {
  lapNumber: number;
  fuelLevel?: number;
  weather: string;
  pitStop: boolean;
}

export interface EasterEgg {
  id: string;
  name: string;
  unlocked: boolean;
}

export interface GrowthMilestone {
  id: string;
  title: string;
  description: string;
  achieved: boolean;
  date?: string;
}

export interface DriverGrowthSnapshot {
  date: string;
  skill: DriverSkill;
  milestones: GrowthMilestone[];
}

export interface PluginSettingValue {
  key: string;
  value: any;
}

export interface SettingsPreset {
  name: string;
  settings: Record<string, any>;
}

export interface SectorNotification {
  sector: number;
  message: string;
  type: 'info' | 'warning' | 'success';
}

export interface CoachingPlanRecord {
  id: string;
  focus: string[];
  exercises: string[];
}

export type DriverPersona = 'Zen Master' | 'Hothead' | 'Smooth Operator' | 'Consistent Pro' | 'Developing' | 'Weekend Warrior';
export type LayoutPresetName = 'minimal' | 'balanced' | 'coaching' | 'data-dense';
