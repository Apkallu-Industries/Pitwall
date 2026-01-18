/**
 * ACADEMY SHARED TYPES
 */

export interface FaultFrequency {
  [key: string]: number;
}

export interface SkillProfile {
  totalSessions: number;
  faultFrequency: FaultFrequency;
  paceTrend: (string | number)[];
  consistencyScore: number;
  paceGap?: number;
}

export interface Session {
  track_name?: string;
  lap_time?: string | number;
  technique_summary?: {
    faults?: { name: string }[];
  };
}

export interface TrialObjective {
  id: string;
  description: string;
  target: number;
}

export interface TrialConfig {
  id: string;
  name: string;
  targetRank: string;
  proctor: string;
  objectives: TrialObjective[];
  ritualLore: string;
}

export interface TrialState {
  progress: { [key: string]: string };
  status: 'ACTIVE' | 'FAILED' | 'COMPLETED';
}
