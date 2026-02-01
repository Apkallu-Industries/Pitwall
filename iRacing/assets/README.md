# iRacing Assets

Generic assets harvested for use in iRacing integration. No sim-specific branding.

## Fonts (`/fonts/`)

Racing-style fonts available for HUD overlays and UI elements:

| Font | Style | Use Case |
|------|-------|----------|

| **Antonio** | Condensed bold | Headlines, lap times, sector deltas |
| **Bahnschrift** | Variable weight | Racing numbers, telemetry displays |
| **Heebo** | Modern sans-serif | Clean UI text, labels |
| **Sansation** | Multiple weights | General purpose, includes Light/Bold/Italic |
| **Ubuntu** | Full weight range | Professional UI, multiple formats (ttf/woff/woff2) |

### Usage in CSS

```css
@font-face {
  font-family: 'Heebo';
  src: url('./fonts/Heebo/Heebo.ttf') format('truetype');
}

@font-face {
  font-family: 'Antonio';
  src: url('./fonts/Antonio/Antonio.ttf') format('truetype');
}
```

## Placeholders (`/placeholders/`)

Generic car silhouette images at multiple resolutions:

- `placeholder_car_128x72.png` - Thumbnail
- `placeholder_car_256x144.png` - Small card
- `placeholder_car_512x288.png` - Medium card
- `placeholder_car_1024x576.png` - Large preview
- `placeholder_car_2048x1152.png` - Full resolution
- `placeholder_logo.png` - Generic logo placeholder

Use these when car images are not yet available.

---
***Harvested: February 2026***
