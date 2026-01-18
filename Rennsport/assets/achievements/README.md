# Achievement Icons

Place square PNG icons here with transparent backgrounds. Each achievement can have a custom icon.

## Naming Convention

Files should be named using the achievement ID with `.png` extension:
- `career_first_session.png`
- `career_consistency_king_rookie.png`
- `nords_nordschleife_under_8.png`
- etc.

## Icon Specifications

| Property | Value |
|----------|-------|
| Format | PNG with transparent background |
| Size | 128x128 pixels (recommended) |
| Aspect Ratio | 1:1 (square) |
| Color | Any - will be styled by UI based on rarity/unlock state |

## How It Works

1. **Custom Icons**: Drop a PNG named `{achievement_id}.png` in this folder
2. **Auto-Detection**: The system automatically picks up new icons on rebuild
3. **Fallback Chain**:
   - Custom icon by achievement ID
   - Category-based default (if configured)
   - Rarity-based default (SVG trophy icons)
   - Emoji fallback (last resort)

## Default Icons (Included)

Rarity-based SVG fallbacks are provided:
- `default_common.svg` - Gray trophy
- `default_uncommon.svg` - Green trophy  
- `default_rare.svg` - Blue trophy
- `default_legendary.svg` - Gold trophy with glow

## Adding Custom Icons

1. Create your icon as a 128x128 PNG with transparent background
2. Name it exactly matching the achievement ID (e.g., `career_first_session.png`)
3. Place it in this folder
4. Rebuild/restart the dev server

The icon will automatically appear on the achievement tile!

## Icon Design Tips

- Use a transparent background so the tile background shows through
- Design at 128x128 but icons will display at ~48x48 in the UI
- Keep important details in the center - edges may be clipped
- Consider how the icon looks in both color (unlocked) and grayscale (locked)
