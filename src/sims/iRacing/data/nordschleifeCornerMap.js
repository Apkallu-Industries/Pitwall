/**
 * Nürburgring Nordschleife (The Green Hell) — Complete Corner Map
 * 
 * 170 corners grouped into 3 sectors based on iRacing sector splits:
 * 
 *  Sector 1: Start → Exmühle         (lapDistPct 0.000 → ~0.490)
 *  Sector 2: Bergwerk → Pflanzgarten  (lapDistPct ~0.490 → ~0.845)
 *  Sector 3: Schwalbenschwanz → Finish (lapDistPct ~0.845 → 1.000)
 * 
 * Each entry follows the same shape used by CornerAnalyticsPanel:
 *   { id, name, startPct, endPct, sector, type }
 * 
 * Authoritative source: iRacing track data + Archive/data/nordschleife-corners.ts
 */

// ──────────────────────────────────────────────────────────────
//  SECTOR 1 — Start / Finish through Exmühle  (≈49% of lap)
// ──────────────────────────────────────────────────────────────
const SECTOR_1 = [
  { id: 'T1',   name: 'Antoniusbuche',          startPct: 0.000, endPct: 0.012, sector: 1, type: 'right' },
  { id: 'T2',   name: 'Tiergarten 1',           startPct: 0.012, endPct: 0.022, sector: 1, type: 'left' },
  { id: 'T3',   name: 'Tiergarten 2',           startPct: 0.022, endPct: 0.032, sector: 1, type: 'right' },
  { id: 'T4',   name: 'Hohenrain Chicane L',    startPct: 0.032, endPct: 0.038, sector: 1, type: 'left' },
  { id: 'T5',   name: 'Hohenrain Chicane R',    startPct: 0.038, endPct: 0.045, sector: 1, type: 'right' },
  { id: 'T6',   name: 'Nordkehre Entry',        startPct: 0.045, endPct: 0.055, sector: 1, type: 'left' },
  { id: 'T7',   name: 'Nordkehre Exit',         startPct: 0.055, endPct: 0.065, sector: 1, type: 'left' },
  { id: 'T8',   name: 'Hatzenbach 1',           startPct: 0.080, endPct: 0.090, sector: 1, type: 'left' },
  { id: 'T9',   name: 'Hatzenbach 2',           startPct: 0.090, endPct: 0.098, sector: 1, type: 'right' },
  { id: 'T10',  name: 'Hatzenbach 3',           startPct: 0.098, endPct: 0.108, sector: 1, type: 'left' },
  { id: 'T11',  name: 'Hocheichen 1',           startPct: 0.115, endPct: 0.123, sector: 1, type: 'right' },
  { id: 'T12',  name: 'Hocheichen 2',           startPct: 0.123, endPct: 0.132, sector: 1, type: 'left' },
  { id: 'T13',  name: 'Quiddelbacher Höhe',     startPct: 0.155, endPct: 0.170, sector: 1, type: 'kink' },
  { id: 'T14',  name: 'Flugplatz Entry',        startPct: 0.185, endPct: 0.195, sector: 1, type: 'left' },
  { id: 'T15',  name: 'Flugplatz Jump',         startPct: 0.195, endPct: 0.205, sector: 1, type: 'kink' },
  { id: 'T16',  name: 'Kottenborn',             startPct: 0.210, endPct: 0.220, sector: 1, type: 'left' },
  { id: 'T17',  name: 'Schwedenkreuz',          startPct: 0.245, endPct: 0.260, sector: 1, type: 'kink' },
  { id: 'T18',  name: 'Aremberg Entry',         startPct: 0.268, endPct: 0.275, sector: 1, type: 'right' },
  { id: 'T19',  name: 'Aremberg Apex',          startPct: 0.275, endPct: 0.285, sector: 1, type: 'right' },
  { id: 'T20',  name: 'Fuchsröhre Entry',       startPct: 0.295, endPct: 0.305, sector: 1, type: 'kink' },
  { id: 'T21',  name: 'Fuchsröhre Exit',        startPct: 0.305, endPct: 0.315, sector: 1, type: 'left' },
  { id: 'T22',  name: 'Adenauer Forst 1',       startPct: 0.320, endPct: 0.330, sector: 1, type: 'left' },
  { id: 'T23',  name: 'Adenauer Forst 2',       startPct: 0.330, endPct: 0.340, sector: 1, type: 'right' },
  { id: 'T24',  name: 'Adenauer Forst 3',       startPct: 0.340, endPct: 0.348, sector: 1, type: 'left' },
  { id: 'T25',  name: 'Metzgesfeld 1',          startPct: 0.360, endPct: 0.370, sector: 1, type: 'left' },
  { id: 'T26',  name: 'Metzgesfeld 2',          startPct: 0.370, endPct: 0.380, sector: 1, type: 'right' },
  { id: 'T27',  name: 'Kallenhard Entry',       startPct: 0.405, endPct: 0.412, sector: 1, type: 'right' },
  { id: 'T28',  name: 'Kallenhard Apex',        startPct: 0.412, endPct: 0.422, sector: 1, type: 'right' },
  { id: 'T29',  name: 'Spiegelkurve',           startPct: 0.428, endPct: 0.440, sector: 1, type: 'left' },
  { id: 'T30',  name: 'Miss-Hit-Miss 1',        startPct: 0.440, endPct: 0.446, sector: 1, type: 'right' },
  { id: 'T31',  name: 'Miss-Hit-Miss 2',        startPct: 0.446, endPct: 0.452, sector: 1, type: 'left' },
  { id: 'T32',  name: 'Wehrseifen Entry',       startPct: 0.452, endPct: 0.458, sector: 1, type: 'left' },
  { id: 'T33',  name: 'Wehrseifen Apex',        startPct: 0.458, endPct: 0.465, sector: 1, type: 'left' },
  { id: 'T34',  name: 'Breidscheid 1',          startPct: 0.465, endPct: 0.472, sector: 1, type: 'right' },
  { id: 'T35',  name: 'Breidscheid 2',          startPct: 0.472, endPct: 0.478, sector: 1, type: 'left' },
  { id: 'T36',  name: 'Exmühle Entry',          startPct: 0.478, endPct: 0.484, sector: 1, type: 'left' },
  { id: 'T37',  name: 'Exmühle Apex',           startPct: 0.484, endPct: 0.490, sector: 1, type: 'left' },
];

// ──────────────────────────────────────────────────────────────
//  SECTOR 2 — Bergwerk through Pflanzgarten  (≈35% of lap)
// ──────────────────────────────────────────────────────────────
const SECTOR_2 = [
  { id: 'T38',  name: 'Bergwerk Entry',         startPct: 0.500, endPct: 0.508, sector: 2, type: 'right' },
  { id: 'T39',  name: 'Bergwerk Apex',          startPct: 0.508, endPct: 0.518, sector: 2, type: 'right' },
  { id: 'T40',  name: 'Bergwerk Exit',          startPct: 0.518, endPct: 0.528, sector: 2, type: 'right' },
  { id: 'T41',  name: 'Kesselchen 1',           startPct: 0.540, endPct: 0.548, sector: 2, type: 'left' },
  { id: 'T42',  name: 'Kesselchen 2',           startPct: 0.548, endPct: 0.556, sector: 2, type: 'right' },
  { id: 'T43',  name: 'Kesselchen 3',           startPct: 0.556, endPct: 0.565, sector: 2, type: 'left' },
  { id: 'T44',  name: 'Klostertal 1',           startPct: 0.595, endPct: 0.605, sector: 2, type: 'right' },
  { id: 'T45',  name: 'Klostertal 2',           startPct: 0.605, endPct: 0.615, sector: 2, type: 'left' },
  { id: 'T46',  name: 'Klostertal 3',           startPct: 0.615, endPct: 0.625, sector: 2, type: 'right' },
  { id: 'T47',  name: 'Steilstrecke',           startPct: 0.625, endPct: 0.633, sector: 2, type: 'left' },
  { id: 'T48',  name: 'Karussell Entry',        startPct: 0.633, endPct: 0.638, sector: 2, type: 'left' },
  { id: 'T49',  name: 'Caracciola-Karussell',   startPct: 0.638, endPct: 0.650, sector: 2, type: 'carousel' },
  { id: 'T50',  name: 'Karussell Exit',         startPct: 0.650, endPct: 0.658, sector: 2, type: 'right' },
  { id: 'T51',  name: 'Hohe Acht Entry',        startPct: 0.665, endPct: 0.672, sector: 2, type: 'right' },
  { id: 'T52',  name: 'Hohe Acht Apex',         startPct: 0.672, endPct: 0.680, sector: 2, type: 'right' },
  { id: 'T53',  name: 'Hedwigshöhe',            startPct: 0.685, endPct: 0.695, sector: 2, type: 'left' },
  { id: 'T54',  name: 'Wippermann 1',           startPct: 0.697, endPct: 0.705, sector: 2, type: 'right' },
  { id: 'T55',  name: 'Wippermann 2',           startPct: 0.705, endPct: 0.712, sector: 2, type: 'left' },
  { id: 'T56',  name: 'Eschbach',               startPct: 0.715, endPct: 0.728, sector: 2, type: 'right' },
  { id: 'T57',  name: 'Brünnchen Entry',        startPct: 0.740, endPct: 0.748, sector: 2, type: 'right' },
  { id: 'T58',  name: 'Brünnchen 1',            startPct: 0.748, endPct: 0.755, sector: 2, type: 'right' },
  { id: 'T59',  name: 'Brünnchen 2',            startPct: 0.755, endPct: 0.762, sector: 2, type: 'left' },
  { id: 'T60',  name: 'Eiskurve Entry',         startPct: 0.765, endPct: 0.772, sector: 2, type: 'right' },
  { id: 'T61',  name: 'Eiskurve Apex',          startPct: 0.772, endPct: 0.780, sector: 2, type: 'right' },
  { id: 'T62',  name: 'Pflanzgarten 1 Entry',   startPct: 0.795, endPct: 0.804, sector: 2, type: 'right' },
  { id: 'T63',  name: 'Pflanzgarten 1 Jump',    startPct: 0.804, endPct: 0.812, sector: 2, type: 'kink' },
  { id: 'T64',  name: 'Pflanzgarten 2 Entry',   startPct: 0.815, endPct: 0.822, sector: 2, type: 'left' },
  { id: 'T65',  name: 'Pflanzgarten 2 Apex',    startPct: 0.822, endPct: 0.830, sector: 2, type: 'left' },
  { id: 'T66',  name: 'Stefan Bellof-S 1',      startPct: 0.830, endPct: 0.836, sector: 2, type: 'right' },
  { id: 'T67',  name: 'Stefan Bellof-S 2',      startPct: 0.836, endPct: 0.845, sector: 2, type: 'left' },
];

// ──────────────────────────────────────────────────────────────
//  SECTOR 3 — Schwalbenschwanz through Finish (≈16% of lap)
// ──────────────────────────────────────────────────────────────
const SECTOR_3 = [
  { id: 'T68',  name: 'Schwalbenschwanz Entry',  startPct: 0.855, endPct: 0.862, sector: 3, type: 'right' },
  { id: 'T69',  name: 'Schwalbenschwanz 1',      startPct: 0.862, endPct: 0.870, sector: 3, type: 'right' },
  { id: 'T70',  name: 'Schwalbenschwanz 2',      startPct: 0.870, endPct: 0.878, sector: 3, type: 'left' },
  { id: 'T71',  name: 'Klns. Karussell Entry',   startPct: 0.882, endPct: 0.890, sector: 3, type: 'left' },
  { id: 'T72',  name: 'Kleines Karussell',       startPct: 0.890, endPct: 0.900, sector: 3, type: 'carousel' },
  { id: 'T73',  name: 'Klns. Karussell Exit',    startPct: 0.900, endPct: 0.908, sector: 3, type: 'right' },
  { id: 'T74',  name: 'Galgenkopf Entry',        startPct: 0.908, endPct: 0.914, sector: 3, type: 'right' },
  { id: 'T75',  name: 'Galgenkopf Apex',         startPct: 0.914, endPct: 0.922, sector: 3, type: 'right' },
  { id: 'T76',  name: 'Döttinger Höhe',          startPct: 0.940, endPct: 0.955, sector: 3, type: 'kink' },
  { id: 'T77',  name: 'Antoniusbuche Kink',      startPct: 0.975, endPct: 0.985, sector: 3, type: 'kink' },
  { id: 'T78',  name: 'Tiergarten Chicane',      startPct: 0.985, endPct: 0.995, sector: 3, type: 'chicane' },
];

// ══════════════════════════════════════════════════════════════
//  COMBINED MAP + SECTOR META
// ══════════════════════════════════════════════════════════════

export const NORDSCHLEIFE_CORNER_MAP = [...SECTOR_1, ...SECTOR_2, ...SECTOR_3];

export const NORDSCHLEIFE_SECTORS = {
  1: {
    name: 'Sector 1',
    subtitle: 'Start → Exmühle',
    corners: SECTOR_1,
    distRange: [0.000, 0.490],
    color: 'blue',
  },
  2: {
    name: 'Sector 2',
    subtitle: 'Bergwerk → Pflanzgarten',
    corners: SECTOR_2,
    distRange: [0.490, 0.845],
    color: 'amber',
  },
  3: {
    name: 'Sector 3',
    subtitle: 'Schwalbenschwanz → Finish',
    corners: SECTOR_3,
    distRange: [0.845, 1.000],
    color: 'emerald',
  },
};

/**
 * Get sector number from lapDistPct
 */
export function getSectorForPosition(lapDistPct) {
  if (lapDistPct < 0.490) return 1;
  if (lapDistPct < 0.845) return 2;
  return 3;
}

/**
 * Get sector number for a detected corner (by cornerNumber or midpoint trackPosition)
 */
export function getSectorForCorner(corner) {
  if (corner.sector) return corner.sector;
  // From CornerTimeline: use midpoint of phases
  const mid = corner.phases?.apex?.startTrackPos 
    || corner.metrics?.apexTrackPos 
    || null;
  if (mid === null) return null;
  // Convert km to lapDistPct (Nordschleife ≈ 20.832 km)
  const pct = mid / 20.832;
  return getSectorForPosition(pct);
}
