/**
 * Corner Alias Mapping Layer
 * Maps mythic/fictional corner names used in DDRE coaching to real-world technical telemetry points.
 */

export const CORNER_ALIASES: Record<string, Record<string, string>> = {
  'Spa-Francorchamps': {
    'Eau Brute': 'Eau Rouge/Raidillon',
    'Eau Brute Left': 'Eau Rouge (T2)',
    'Eau Brute Right': 'Raidillon (T4)',
    'La Garette': 'La Source (T1)',
    'The Great Descent': 'Kemmel Straight',
    'Bus Stop Chicane': 'Bus Stop (T19-T20)'
  },
  'Nürburgring Nordschleife': {
    'Rettig': 'Hatzenbach',
    'Kesselrettes': 'Kesselchen',
    'The Flight': 'Flugplatz',
    'The Carousel': 'Karussell',
    'The End': 'Döttinger Höhe'
  },
  'Nürburgring GP': {
    'Mercedes Arena': 'Mercedes-Benz Arena (T1-T4)',
    'Schumacher S': 'Schumacher S (T8-T9)',
    'Warsteiner Curve': 'Warsteiner-Kurve (T15)'
  },
  'Red Bull Ring': {
    'Castrol Edge': 'Niki Lauda (T1)',
    'Remus': 'Remus (T3)',
    'Schlossgold': 'Schlossgold (T4)',
    'Rindt': 'Rindt (T9)',
    'Red Bull Mobile': 'Red Bull Mobile (T10)'
  }
};

/**
 * Resolves a potentially fictional corner name to its technical counterpart.
 * @param trackName The name of the track
 * @param cornerName The name to resolve
 * @returns The resolved name, or the original if no mapping exists
 */
export function resolveCornerName(trackName: string, cornerName: string): string {
  const trackMap = CORNER_ALIASES[trackName];
  if (!trackMap) return cornerName;
  
  return trackMap[cornerName] || cornerName;
}

/**
 * Gets a list of all fictional names for a track.
 */
export function getFictionalNames(trackName: string): string[] {
  const trackMap = CORNER_ALIASES[trackName];
  return trackMap ? Object.keys(trackMap) : [];
}
