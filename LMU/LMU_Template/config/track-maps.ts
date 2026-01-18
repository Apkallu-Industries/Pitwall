// config/track-maps.ts
// Configuration for track maps and coordinate transforms
// 
// 🏛️ THE ARCHITECT'S VAULT
// All track assets now flow through /assets/tracks/
// Replace images with same filename → instant Cathedral update

import { TrackAssets } from './assets';

export interface TrackMapConfig {
  name: string;
  svgPath: string; // Vault path: /assets/tracks/{track-name}.svg
  bounds: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
  };
  rotation?: number; // Degrees - positive is clockwise, negative is counter-clockwise
  widthProfile?: Array<{ lapDistPct: number; width: number }>; // Variable track width in meters
  enabled: boolean;
}

export const TRACK_MAPS: Record<string, TrackMapConfig> = {
  'Algarve International Circuit': {
    name: 'Algarve International Circuit',
    svgPath: TrackAssets.getMap('algarve-international-circuit'),
    bounds: {
      minX: -267.47992553710935,
      maxX: 398.8669372558594,
      minZ: -536.1526245117187,
      maxZ: 601.1957336425781
    },
    enabled: true
  },
  
  'Autodromo Enzo e Dino Ferrari': {
    name: 'Autodromo Enzo e Dino Ferrari',
    svgPath: TrackAssets.getMap('imola'),
    bounds: {
      minX: -1138.5598340231277,
      maxX: 670.184790701818,
      minZ: -135.54788920084636,
      maxZ: 868.738286089216
    },
    enabled: true
  },
  
  'Bahrain Paddock Circuit': {
    name: 'Bahrain Paddock Circuit',
    svgPath: TrackAssets.getMap('bahrain-paddock'),
    bounds: {
      minX: -230.69947814941406,
      maxX: 488.134619140625,
      minZ: -429.3416341145833,
      maxZ: 721.6343017578125
    },
    enabled: true
  },
  
  'Bahrain International Circuit': {
    name: 'Bahrain International Circuit',
    svgPath: TrackAssets.getMap('bahrain'),
    bounds: {
      minX: -234.982437689138,
      maxX: 569.0580940266744,
      minZ: -451.2044261588207,
      maxZ: 719.8513432499334
    },
    widthProfile: [
      { lapDistPct: 0.00, width: 14.5 }, // Start/Finish
      { lapDistPct: 0.08, width: 14.5 }, // T1-T2 braking zone
      { lapDistPct: 0.18, width: 14.0 }, // T3 exit
      { lapDistPct: 0.25, width: 14.0 }, // T4 crest
      { lapDistPct: 0.40, width: 13.5 }, // T5-T7 sweep
      { lapDistPct: 0.52, width: 14.5 }, // T8 hairpin
      { lapDistPct: 0.65, width: 13.5 }, // T9-T10 downhill braking
      { lapDistPct: 0.77, width: 14.0 }, // T11-T12
      { lapDistPct: 0.85, width: 14.0 }, // T13
      { lapDistPct: 0.95, width: 14.5 }, // T14-T15 final corner
      { lapDistPct: 1.00, width: 14.5 }  // Back to start
    ],
    enabled: true
  },
  
  'Circuit de Spa-Francorchamps': {
    name: 'Circuit de Spa-Francorchamps',
    svgPath: '/track-maps/track-circuit-de-spa-francorchamps.svg',
    bounds: {
      minX: -559.2524933991609,
      maxX: 697.3408981565445,
      minZ: -963.9978603786892,
      maxZ: 1053.3214405201097
    },
    widthProfile: [
      { lapDistPct: 0.00, width: 14 },   // Start/Finish
      { lapDistPct: 0.02, width: 15 },   // La Source
      { lapDistPct: 0.10, width: 11 },   // Eau Rouge / Raidillon
      { lapDistPct: 0.20, width: 12 },   // Kemmel Straight
      { lapDistPct: 0.30, width: 10.5 }, // Les Combes
      { lapDistPct: 0.35, width: 10 },   // Bruxelles
      { lapDistPct: 0.40, width: 10 },   // No Name
      { lapDistPct: 0.50, width: 12 },   // Pouhon
      { lapDistPct: 0.60, width: 10.5 }, // Fagnes
      { lapDistPct: 0.70, width: 11.5 }, // Stavelot
      { lapDistPct: 0.80, width: 14 },   // Blanchimont
      { lapDistPct: 0.90, width: 13 },   // Bus Stop
      { lapDistPct: 1.00, width: 14 }    // Back to start
    ],
    enabled: true
  },
  
  'Circuit de la Sarthe': {
    name: 'Circuit de la Sarthe',
    svgPath: TrackAssets.getMap('lemans'),
    bounds: {
      minX: -127.84070078531902,
      maxX: 2394.62470703125,
      minZ: -2349.334505208333,
      maxZ: 3076.595654296875
    },
    enabled: true
  },
  
  'Lusail International Circuit': {
    name: 'Lusail International Circuit',
    svgPath: TrackAssets.getMap('lusail'),
    bounds: {
      minX: -62.46774927775065,
      maxX: 898.65107421875,
      minZ: -1127.435302734375,
      maxZ: 328.41843566894534
    },
    rotation: -90, // Counter-clockwise 90 degrees
    enabled: true
  },
  
  'Autódromo José Carlos Pace': {
    name: 'Autódromo José Carlos Pace',
    svgPath: TrackAssets.getMap('interlagos'),
    bounds: {
      minX: -150.69587877061633,
      maxX: 498.07561713324657,
      minZ: -585.1746447527851,
      maxZ: 440.98605855305993
    },
    widthProfile: [
      { lapDistPct: 0.00, width: 14.5 }, // Start/Finish
      { lapDistPct: 0.09, width: 15.0 }, // Senna S (widest - overtaking zone)
      { lapDistPct: 0.20, width: 12.5 }, // Curva do Sol
      { lapDistPct: 0.30, width: 13.5 }, // Reta Oposta (back straight)
      { lapDistPct: 0.41, width: 12.0 }, // Descida do Lago
      { lapDistPct: 0.52, width: 11.5 }, // Ferradura
      { lapDistPct: 0.63, width: 11.0 }, // Laranjinha (narrowest)
      { lapDistPct: 0.72, width: 11.5 }, // Pinheirinho
      { lapDistPct: 0.80, width: 11.0 }, // Bico de Pato
      { lapDistPct: 0.87, width: 11.5 }, // Mergulho
      { lapDistPct: 0.93, width: 12.5 }, // Juncão
      { lapDistPct: 1.00, width: 13.5 }  // Subida dos Boxes (uphill to start)
    ],
    enabled: true
  },
  
  'Circuit of the Americas': {
    name: 'Circuit of the Americas',
    svgPath: TrackAssets.getMap('cota'),
    bounds: {
      minX: -747.9102696171514,
      maxX: 1050.1486002604167,
      minZ: -420.2416039360894,
      maxZ: 620.7943870261864
    },
    widthProfile: [
      { lapDistPct: 0.00, width: 15.0 }, // Start/Finish
      { lapDistPct: 0.04, width: 15.5 }, // Turn 1 uphill hairpin
      { lapDistPct: 0.12, width: 12.0 }, // Esses T2-T6 (Maggots-Becketts style)
      { lapDistPct: 0.19, width: 12.5 }, // T7-T9
      { lapDistPct: 0.26, width: 14.5 }, // Turn 11 hairpin
      { lapDistPct: 0.30, width: 15.5 }, // Back straight
      { lapDistPct: 0.35, width: 14.5 }, // Turn 12 braking zone
      { lapDistPct: 0.39, width: 12.5 }, // Stadium complex T13-T15
      { lapDistPct: 0.44, width: 12.0 }, // Triple right T16-T18
      { lapDistPct: 0.48, width: 12.5 }, // Turn 19
      { lapDistPct: 0.52, width: 13.5 }, // Turn 20
      { lapDistPct: 1.00, width: 15.0 }  // Back to start
    ],
    enabled: true
  },
  
  'Fuji Speedway': {
    name: 'Fuji Speedway',
    svgPath: TrackAssets.getMap('fuji'),
    bounds: {
      minX: -643.6928015814888,
      maxX: 613.614976671007,
      minZ: -442.93853081597223,
      maxZ: 799.7912960476345
    },
    widthProfile: [
      { lapDistPct: 0.00, width: 15.0 }, // Start/Finish (wide grid)
      { lapDistPct: 0.08, width: 15.0 }, // T1 TGR Corner (heavy braking, overtaking)
      { lapDistPct: 0.20, width: 12.5 }, // T2-T3 (technical sweep)
      { lapDistPct: 0.35, width: 12.5 }, // T4-T6 (mid-lap technical)
      { lapDistPct: 0.50, width: 12.5 }, // T7-T9
      { lapDistPct: 0.58, width: 12.0 }, // T10 Dunlop Corner (tight radius)
      { lapDistPct: 0.71, width: 12.5 }, // T11-T13
      { lapDistPct: 0.83, width: 12.5 }, // T14-T15
      { lapDistPct: 1.00, width: 13.5 }  // T16 Panasonic Corner (exit to 1.475km straight)
    ],
    enabled: true
  },
  
  'Silverstone Grand Prix Circuit - ELMS': {
    name: 'Silverstone Grand Prix Circuit - ELMS',
    svgPath: TrackAssets.getMap('silverstone'),
    bounds: {
      minX: -464.8296540416191,
      maxX: 544.9540636547946,
      minZ: -872.3477595216334,
      maxZ: 837.8902276250433
    },
    widthProfile: [
      { lapDistPct: 0.00, width: 15.0 }, // Start/Finish (Wellington Straight)
      { lapDistPct: 0.05, width: 14.5 }, // Abbey (T1-T2)
      { lapDistPct: 0.12, width: 13.5 }, // Farm Curve (T3)
      { lapDistPct: 0.20, width: 12.0 }, // Village (T4-T6, tight complex)
      { lapDistPct: 0.30, width: 11.5 }, // Loop/Aintree (T7-T8, narrow)
      { lapDistPct: 0.40, width: 13.0 }, // Brooklands (T9)
      { lapDistPct: 0.50, width: 12.5 }, // Luffield (T10-T11)
      { lapDistPct: 0.60, width: 14.0 }, // Woodcote (T12, onto Hangar Straight)
      { lapDistPct: 0.70, width: 15.0 }, // Hangar Straight (widest)
      { lapDistPct: 0.78, width: 13.0 }, // Stowe (T13, heavy braking)
      { lapDistPct: 0.83, width: 11.0 }, // Vale (T14, tight)
      { lapDistPct: 0.88, width: 11.5 }, // Club (T15, narrow chicane)
      { lapDistPct: 0.95, width: 13.5 }, // Abbey acceleration
      { lapDistPct: 1.00, width: 15.0 }  // Back to start/finish
    ],
    enabled: true
  },
  
  'Autodromo Nazionale Monza': {
    name: 'Autodromo Nazionale Monza',
    svgPath: TrackAssets.getMap('monza'),
    bounds: {
      minX: -315.75560703984013,
      maxX: 939.1588403425022,
      minZ: -1225.427497314042,
      maxZ: 935.0596777065527
    },
    widthProfile: [
      { lapDistPct: 0.00, width: 14.0 }, // Start/Finish (Rettifilo Tribune)
      { lapDistPct: 0.08, width: 14.5 }, // Prima Variante (T1-T2 chicane)
      { lapDistPct: 0.19, width: 13.0 }, // Curva Grande (T3, wide sweeper)
      { lapDistPct: 0.27, width: 13.5 }, // Seconda Variante (T4-T5 chicane)
      { lapDistPct: 0.38, width: 12.5 }, // Lesmo 1 (T6)
      { lapDistPct: 0.45, width: 12.5 }, // Lesmo 2 (T7)
      { lapDistPct: 0.58, width: 13.5 }, // Serraglio (T8)
      { lapDistPct: 0.68, width: 13.5 }, // Ascari (T9-T11 complex)
      { lapDistPct: 0.78, width: 14.0 }, // Parabolica entry (T11)
      { lapDistPct: 0.88, width: 13.5 }, // Parabolica apex
      { lapDistPct: 1.00, width: 14.5 }  // Parabolica exit onto main straight
    ],
    enabled: true
  },
  
  'Sebring International Raceway': {
    name: 'Sebring International Raceway',
    svgPath: TrackAssets.getMap('sebring'),
    bounds: {
      minX: -520.895935034722,
      maxX: 664.486106456237,
      minZ: -594.476501247768,
      maxZ: 391.271958809042
    },
    widthProfile: [
      { lapDistPct: 0.00, width: 13.0 }, // Start/Finish
      { lapDistPct: 0.25, width: 12.5 }, // First quarter
      { lapDistPct: 0.50, width: 12.0 }, // Mid-lap
      { lapDistPct: 0.75, width: 12.5 }, // Third quarter
      { lapDistPct: 1.00, width: 13.0 }  // Back to start
    ],
    enabled: true
  },
  
  'Nürburgring Nordschleife 24hrs': {
    name: 'Nürburgring Nordschleife 24hrs',
    svgPath: TrackAssets.getMap('nordschleife'),
    bounds: {
      minX: 138.532,
      maxX: 288.014,
      minZ: -426.545,
      maxZ: -219.782
    },
    widthProfile: [
      { lapDistPct: 0.00, width: 12.0 },  // Start/Finish
      { lapDistPct: 0.02, width: 11.0 },  // Hatzenbach
      { lapDistPct: 0.08, width: 10.0 },  // Hocheichen
      { lapDistPct: 0.12, width: 9.5 },   // Quiddelbacher-Höhe
      { lapDistPct: 0.16, width: 10.5 },  // Flugplatz
      { lapDistPct: 0.20, width: 11.0 },  // Schwedenkreuz
      { lapDistPct: 0.30, width: 9.5 },   // Aremberg
      { lapDistPct: 0.35, width: 10.0 },  // Fuchsröhre
      { lapDistPct: 0.42, width: 9.0 },   // Adenauer Forst
      { lapDistPct: 0.48, width: 10.5 },  // Metzgesfeld
      { lapDistPct: 0.52, width: 9.5 },   // Kallenhard
      { lapDistPct: 0.58, width: 10.0 },  // Wehrseifen
      { lapDistPct: 0.62, width: 9.5 },   // Ex-Mühle
      { lapDistPct: 0.67, width: 11.0 },  // Lauda-Links / Bergwerk
      { lapDistPct: 0.72, width: 10.0 },  // Kesselchen
      { lapDistPct: 0.76, width: 9.5 },   // Mutkurve
      { lapDistPct: 0.80, width: 10.5 },  // Klostertal
      { lapDistPct: 0.85, width: 11.0 },  // Karussell
      { lapDistPct: 0.88, width: 10.0 },  // Hohe Acht
      { lapDistPct: 0.92, width: 11.5 },  // Wippermann
      { lapDistPct: 0.95, width: 12.0 },  // Eschbach
      { lapDistPct: 0.98, width: 12.5 },  // Brünnchen
      { lapDistPct: 1.00, width: 12.0 }   // Antoniusbuche
    ],
    enabled: true
  }
};

/**
 * Get track map configuration for a given track name
 * Uses fuzzy matching to handle slight name variations
 */
export function getTrackMapConfig(trackName: string): TrackMapConfig | null {
  // Exact match first
  if (TRACK_MAPS[trackName]) {
    return TRACK_MAPS[trackName];
  }
  
  // Fuzzy match (case-insensitive, partial match)
  const normalizedInput = trackName.toLowerCase().trim();
  const match = Object.entries(TRACK_MAPS).find(([key]) => 
    key.toLowerCase().includes(normalizedInput) || 
    normalizedInput.includes(key.toLowerCase())
  );
  
  return match ? match[1] : null;
}

/**
 * Get list of all available tracks with generated maps
 */
export function getAvailableTracks(): TrackMapConfig[] {
  return Object.values(TRACK_MAPS).filter(config => config.enabled);
}
