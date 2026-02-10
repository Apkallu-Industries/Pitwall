export interface TrackMapConfig {
    name: string;
    enabled: boolean;
    svgPath: string;
    bounds: {
        minX: number;
        maxX: number;
        minZ: number;
        maxZ: number;
    };
    rotation?: number;
}

export const TRACK_MAPS: Record<string, TrackMapConfig> = {
    'spa': {
        name: 'Circuit de Spa-Francorchamps',
        enabled: true,
        svgPath: '/track-maps/track-circuit-de-spa-francorchamps.svg',
        bounds: {
            minX: -578.4,
            maxX: 708.2,
            minZ: -1063.4,
            maxZ: 974.4
        },
        rotation: -90
    },
    'le_mans': {
        name: 'Circuit de la Sarthe',
        enabled: true,
        svgPath: '/track-maps/track-circuit-24-heures-du-mans.svg',
        bounds: {
            minX: -2000,
            maxX: 2000,
            minZ: -2000,
            maxZ: 2000
        },
        rotation: 0
    }
};

export function getTrackMapConfig(trackName: string): TrackMapConfig | undefined {
    if (!trackName) return undefined;

    // Normalize track name (lowercase, remove spaces/special chars)
    const normalizedKey = trackName.toLowerCase().replace(/[^a-z0-9]/g, '_');

    // Try direct match or partial match
    return TRACK_MAPS[normalizedKey] ||
        Object.values(TRACK_MAPS).find(cfg =>
            normalizedKey.includes(cfg.name.toLowerCase().replace(/[^a-z0-9]/g, '_'))
        );
}
