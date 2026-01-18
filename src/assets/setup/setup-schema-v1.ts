/**
 * Setup Schema v1.0 (Cathedral Standard)
 * Defines the canonical structure for all DDRE setup reports and artifacts.
 */

export interface Provenance {
  track: string;
  layout?: string;
  car: string;
  session: string;
  author: string;
  timestamp: string; // ISO-8601
  game: string;
}

export type SignedValue = string; // e.g., "+3 clicks", "-0.02 deg"
export type UnsignedValue = string; // e.g., "135 N/mm", "22.2 PSI"

export interface SetupCornerData<T = UnsignedValue> {
  fl: T;
  fr: T;
  rl: T;
  rr: T;
}

export interface SetupAxleData<T = UnsignedValue> {
  front: T;
  rear: T;
}

export interface SetupReportV1 {
  provenance: Provenance;
  summary: string;
  
  configurations: Array<{
    variant: 'balanced' | 'stable' | 'aggressive' | string;
    name: string;
    description: string;
    
    suspension: {
      springs: SetupAxleData; // Unit: "N/mm"
      arbs: SetupAxleData<SignedValue>; // Unit: "+/- clicks"
      rideHeight: SetupAxleData; // Unit: "mm"
      camber: SetupAxleData<SignedValue>; // Unit: "+/- deg"
      toe: SetupAxleData<SignedValue>; // Unit: "+/- deg"
    };
    
    dampers: {
      slowBump: SetupAxleData; // Unit: "N/m/s"
      fastBump?: SetupAxleData;
      slowRebound?: SetupAxleData;
      fastRebound?: SetupAxleData;
    };
    
    aero: {
      frontWing: SignedValue; // Unit: "+/- clicks"
      rearWing: SignedValue;  // Unit: "+/- clicks"
      splitter?: UnsignedValue; // Unit: "mm"
      brakeDucts?: SetupAxleData;
    };
    
    differential: {
      preload: UnsignedValue; // Unit: "Nm"
      power: UnsignedValue;   // Unit: "%"
      coast: UnsignedValue;   // Unit: "%"
      clutches?: UnsignedValue;
    };
    
    tires: {
      pressures: SetupCornerData; // Unit: "PSI"
      compound: string;
    link: string; // Internal compound link
    };

    electronics?: {
      tc1?: UnsignedValue; // Unit: "level"
      tc2?: UnsignedValue; // Unit: "level"
      abs?: UnsignedValue; // Unit: "level"
      ecuMap?: UnsignedValue; // Unit: "level"
    };
    
    tradeoffs?: string[];
    coachingTips?: string[];
  }>;

  
  cornerMap?: Record<string, string>;
}

/**
 * Unit Constants (Canonical)
 */
import { CANONICAL_UNITS } from './setup-constants.js';
export { CANONICAL_UNITS };

