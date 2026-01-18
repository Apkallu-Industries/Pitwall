/**
 * 🏛️ THE ARCHITECT'S VAULT - Asset Path Management
 * 
 * "Every image is a relic. Every icon is a blueprint."
 * 
 * Centralized asset path configuration for DDRE.
 * All visual assets flow through /assets/ vault structure.
 * Replace images with same filename → instant Cathedral update, zero code changes.
 */

/**
 * Asset vault base paths
 */
export const ASSET_PATHS = {
  TRACKS: '/assets/tracks',
  UI: '/assets/ui',
  BADGES: '/assets/badges',
  ICONS: '/assets/icons',
  CONTRIBUTORS: '/assets/contributors',
  MISC: '/assets/misc'
} as const;

/**
 * Track asset helpers
 */
export const TrackAssets = {
  /**
   * Get track map SVG path from vault
   * @param trackName - Track name (e.g., "spa", "nordschleife", "monza")
   * @returns Full path to track SVG in vault
   */
  getMap: (trackName: string): string => {
    const normalized = trackName.toLowerCase().replace(/\s+/g, '-');
    return `${ASSET_PATHS.TRACKS}/${normalized}.svg`;
  },

  /**
   * Get all available track names
   */
  available: [
    'spa',
    'nordschleife',
    'monza',
    'imola',
    'silverstone',
    'sebring',
    'lemans',
    'bahrain',
    'algarve',
    'interlagos',
    'cota',
    'fuji',
    'lusail'
  ] as const
};

/**
 * Badge asset helpers (Tier-based system)
 */
export const BadgeAssets = {
  /**
   * Get tier badge SVG path from vault
   * @param tier - Tier name ("bronze", "silver", "gold", "platinum")
   * @returns Full path to tier badge SVG
   */
  getTier: (tier: 'bronze' | 'silver' | 'gold' | 'platinum'): string => {
    return `${ASSET_PATHS.BADGES}/${tier}.svg`;
  },

  /**
   * Get special achievement badge
   */
  getSpecial: (badge: 'architect-of-speed'): string => {
    return `${ASSET_PATHS.BADGES}/${badge}.svg`;
  },

  /**
   * All tier badges
   */
  tiers: ['bronze', 'silver', 'gold', 'platinum'] as const
};

/**
 * UI asset helpers
 */
export const UIAssets = {
  /**
   * Get UI element from vault
   */
  get: (element: 'background' | 'vault-door' | 'stained-glass' | 'glitch-overlay' | 'cathedral-header' | 'scroll-locked'): string => {
    return `${ASSET_PATHS.UI}/${element}.png`;
  },

  /**
   * Vault door icon (for locked content)
   */
  vaultDoor: `${ASSET_PATHS.UI}/vault-door.svg`,

  /**
   * Cathedral stained glass (for corner benchmarks)
   */
  stainedGlass: `${ASSET_PATHS.UI}/stained-glass.svg`
};

/**
 * Icon asset helpers
 */
export const IconAssets = {
  /**
   * Get icon from vault
   */
  get: (icon: 'telemetry' | 'damper' | 'corner' | 'achievement' | 'lap' | 'sector' | 'locked' | 'unlocked'): string => {
    return `${ASSET_PATHS.ICONS}/${icon}.png`;
  },

  /**
   * Telemetry icon
   */
  telemetry: `${ASSET_PATHS.ICONS}/telemetry.png`,

  /**
   * Damper/suspension icon
   */
  damper: `${ASSET_PATHS.ICONS}/damper.png`,

  /**
   * Corner mastery icon
   */
  corner: `${ASSET_PATHS.ICONS}/corner.png`
};

/**
 * Contributor asset helpers
 */
export const ContributorAssets = {
  /**
   * Get contributor tier icon
   */
  getTier: (tier: 'architect' | 'craftsman' | 'apprentice' | 'initiate'): string => {
    return `${ASSET_PATHS.CONTRIBUTORS}/${tier}.png`;
  },

  /**
   * Inner circle badge
   */
  innerCircle: `${ASSET_PATHS.CONTRIBUTORS}/inner-circle.png`,

  /**
   * Vault access icon
   */
  vaultAccess: `${ASSET_PATHS.CONTRIBUTORS}/vault-access.png`
};

/**
 * Fallback/misc assets
 */
export const MiscAssets = {
  /**
   * Loading animation
   */
  loading: `${ASSET_PATHS.MISC}/loading.gif`,

  /**
   * Error state icon
   */
  error: `${ASSET_PATHS.MISC}/error.png`,

  /**
   * Placeholder (for missing assets)
   */
  placeholder: `${ASSET_PATHS.MISC}/placeholder.png`,

  /**
   * Matrix code rain (locked content effect)
   */
  matrixCode: `${ASSET_PATHS.MISC}/matrix-code.gif`
};

/**
 * Helper function to get asset with fallback
 * @param primaryPath - Primary asset path to try
 * @param fallbackPath - Fallback path if primary fails
 * @returns Asset path (with fallback support)
 */
export function getAssetWithFallback(primaryPath: string, fallbackPath: string = MiscAssets.placeholder): string {
  // In production, you might want to check if the asset exists
  // For now, return primary with fallback in error handler
  return primaryPath || fallbackPath;
}

/**
 * Tier-to-rarity mapping (for backward compatibility)
 */
export const TIER_TO_RARITY = {
  bronze: 'common',
  silver: 'rare',
  gold: 'epic',
  platinum: 'legendary'
} as const;

/**
 * Rarity-to-tier mapping
 */
export const RARITY_TO_TIER = {
  common: 'bronze',
  rare: 'silver',
  epic: 'gold',
  legendary: 'platinum'
} as const;

/**
 * Tier lore (Cathedral mythology)
 */
export const TIER_LORE = {
  bronze: '"You can see the corner. Can you feel it?"',
  silver: '"The dampers speak. Are you listening?"',
  gold: '"Speed is physics made art."',
  platinum: '"Welcome, Architect. The vault is yours."',
  architect: '"You don\'t chase speed—you build it. Physics bends to your will."'
} as const;
