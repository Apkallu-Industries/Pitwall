/**
 * src/lib/intelligence/setupCapabilities.ts
 * Parameter normalization and capability maps.
 */

export enum ParameterPriority {
    CRITICAL = 1,
    HIGH = 2,
    MEDIUM = 3,
    LOW = 4,
    EXPERIMENTAL = 5,
}

export interface ParameterDefinition {
    token: string;
    aliases: string[];
    priority: ParameterPriority;
    category: 'Tires' | 'Suspension' | 'Aero' | 'Brakes' | 'Alignment' | 'Drivetrain' | 'Electronics' | 'Engine';
    description: string;
}

export const normalize = (s: string): string =>
    (s || "")
        .toLowerCase()
        .replace(/[\s_,./()[\]{}-]/g, "")
        .replace(/[^\w]/g, "");

export const PARAMETER_DEFINITIONS: ParameterDefinition[] = [
    { token: 'tirepressure', aliases: ['tire pressure', 'tyre pressure', 'pressure'], priority: ParameterPriority.CRITICAL, category: 'Tires', description: 'Tire inflation pressure' },
    { token: 'brakebalance', aliases: ['brake balance', 'brake bias'], priority: ParameterPriority.CRITICAL, category: 'Brakes', description: 'Distribution of braking force' },
    { token: 'arb', aliases: ['anti-roll bar', 'arb', 'sway bar'], priority: ParameterPriority.CRITICAL, category: 'Suspension', description: 'Controls roll stiffness' },
    { token: 'rearwing', aliases: ['rear wing', 'rearwing'], priority: ParameterPriority.HIGH, category: 'Aero', description: 'Rear downforce level' },
    { token: 'frontwing', aliases: ['front wing', 'splitter'], priority: ParameterPriority.HIGH, category: 'Aero', description: 'Front downforce level' },
    { token: 'rideheight', aliases: ['ride height', 'rideheight', 'rake'], priority: ParameterPriority.HIGH, category: 'Suspension', description: 'Distance from ground' },
    { token: 'springrate', aliases: ['spring rate', 'springs'], priority: ParameterPriority.HIGH, category: 'Suspension', description: 'Suspension stiffness' },
    { token: 'camber', aliases: ['camber'], priority: ParameterPriority.HIGH, category: 'Alignment', description: 'Wheel tilt angle' },
    { token: 'toe', aliases: ['toe'], priority: ParameterPriority.MEDIUM, category: 'Alignment', description: 'Wheel pointing angle' },
    { token: 'dampers', aliases: ['bump', 'rebound', 'damping'], priority: ParameterPriority.MEDIUM, category: 'Suspension', description: 'Controls suspension speed' },
    { token: 'differential', aliases: ['differential', 'diff', 'preload'], priority: ParameterPriority.MEDIUM, category: 'Drivetrain', description: 'Power distribution' },
];

export const parameterToToken = (param: string): string => {
    const n = normalize(param);
    for (const entry of PARAMETER_DEFINITIONS) {
        for (const a of entry.aliases) {
            if (n.includes(normalize(a))) return entry.token;
        }
    }
    return n;
};

export const getParameterPriority = (token: string): ParameterPriority => {
    const def = PARAMETER_DEFINITIONS.find(p => p.token === token.toLowerCase());
    return def?.priority ?? ParameterPriority.MEDIUM;
};

export const sortByPriority = <T extends { parameter: string }>(recommendations: T[]): T[] => {
    return [...recommendations].sort((a, b) => {
        const tokenA = parameterToToken(a.parameter);
        const tokenB = parameterToToken(b.parameter);
        return getParameterPriority(tokenA) - getParameterPriority(tokenB);
    });
};

export function getCapabilitiesForCar(carName: string) {
    // Basic implementation, can be expanded per sim
    return {
        editable: PARAMETER_DEFINITIONS.map(p => p.token),
        locked: [] as string[]
    };
}
