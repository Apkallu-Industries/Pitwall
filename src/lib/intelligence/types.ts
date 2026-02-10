/**
 * src/lib/intelligence/types.ts
 * Core types for DDRE Intelligence System.
 */

export type TriLevel = "High" | "Medium" | "Low";

export interface SessionContext {
    setupContent: string;
    parsedSetup?: any;
    problem: string;
    track: string;
    car: string;
    weather?: any;
    driverSkill?: string;
}

export interface SetupRecommendation {
    parameter: string;
    currentValue: string;
    newValue: string;
    reason: string;
    confidence: TriLevel | "Experimental";
    category: "Aero" | "Tires" | "Geometry" | "Dampers" | "Differential" | "Springs" | "Drivetrain" | "Alignment" | "Ride Height" | "Brakes";
}

export interface CornerDiagnostic {
    cornerNumber: number;
    cornerName?: string;
    cornerType: 'left' | 'right';
    phase: 'entry' | 'apex' | 'exit';
    symptom: 'understeer' | 'oversteer' | 'neutral' | 'braking_instability' | 'traction_loss';
    deltaLoss?: number;
    confidence: number;
    telemetryEvidence?: any;
}

export interface FlowchartRecommendation extends SetupRecommendation {
    cornerSpecific: boolean;
    affectedCorners?: number[];
    priority: number;
    coaching: string;
    teaching?: string;
    exercise?: {
        id: string;
        title: string;
        description: string;
        objective: string;
    };
    flowchartPath?: string;
    reasoning?: string;
    telemetryEvidence?: any;
}
