# 🏛️ THE ARCHITECT'S VAULT - Component Asset Mapping

**Complete reference: Which components use which vault assets**

> "Every component breathes through the Vault. Every image flows through centralized helpers."

---

## **📍 Track Assets** (`/assets/tracks/`)

### **Components Using Track Maps:**

| Component | Asset Helper | Tracks Used | Status |
|-----------|-------------|-------------|--------|
| `LMUTrackMapWidget.tsx` | `TrackAssets.getMap()` via `TRACK_MAPS` | All 13 tracks | ✅ Wired |
| `LMUTrackMapSplineWidget.tsx` | `TrackAssets.getMap()` via `TRACK_MAPS` | All 13 tracks | ✅ Wired |
| `LiveTrackMap.tsx` | `TRACK_MAPS.svgPath` | All 13 tracks | ✅ Wired |
| `LMUSVGTrackMap.tsx` | `layout.svgPath` prop | All 13 tracks | ✅ Wired |

**Tracks in Vault:**
1. Spa-Francorchamps (`spa.svg`)
2. Nürburgring Nordschleife (`nordschleife.svg`)
3. Autodromo Nazionale Monza (`monza.svg`)
4. Autodromo Enzo e Dino Ferrari - Imola (`imola.svg`)
5. Silverstone Grand Prix Circuit (`silverstone.svg`)
6. Sebring International Raceway (`sebring.svg`)
7. Circuit de la Sarthe - Le Mans (`lemans.svg`)
8. Bahrain International Circuit (`bahrain.svg`)
9. Bahrain Paddock Circuit (`bahrain-paddock.svg`)
10. Algarve International Circuit (`algarve-international-circuit.svg`)
11. Autódromo José Carlos Pace - Interlagos (`interlagos.svg`)
12. Circuit of the Americas - COTA (`cota.svg`)
13. Fuji Speedway (`fuji.svg`)
14. Lusail International Circuit (`lusail.svg`)

**Asset Status:**
- ✅ **Config wired**: All tracks use `TrackAssets.getMap()` in `TRACK_MAPS`
- ⏳ **Images pending**: Need to copy existing `/track-maps/*.svg` → `/assets/tracks/*.svg`

---

## **🏅 Badge Assets** (`/assets/badges/`)

### **Components Using Badges:**

| Component | Asset Helper | Badges Used | Status |
|-----------|-------------|-------------|--------|
| `AchievementGalleryWidget.tsx` | `BadgeAssets` (future) | All tiers | ⏳ Pending |
| `BadgeGrid.tsx` | `BadgeAssets` (future) | All tiers | ⏳ Pending |
| `AchievementBadge.tsx` | Direct badge rendering | Tier-specific | ⏳ Pending |

**Badges in Vault:**
1. Bronze Initiate (`bronze.svg`) ✅ Created
2. Silver Apprentice (`silver.svg`) ✅ Created
3. Gold Craftsman (`gold.svg`) ✅ Created
4. Platinum Architect (`platinum.svg`) ✅ Created
5. Architect of Speed (`architect-of-speed.svg`) ✅ Created

**Asset Status:**
- ✅ **SVG placeholders created**: All tier badges ready
- ⏳ **Component wiring**: Need to update AchievementBadge to use `BadgeAssets.getTier()`

---

## **🎨 UI Assets** (`/assets/ui/`)

### **Components Using UI Elements:**

| Component | Asset | Usage | Status |
|-----------|-------|-------|--------|
| `AchievementGalleryWidget.tsx` | `cathedral-header.png` | Header background | ⏳ Pending |
| `BadgeGrid.tsx` | `vault-door.svg` | Locked achievement overlay | ⏳ Pending |
| `BadgeGrid.tsx` | `glitch-overlay.png` | Locked tier effect | ⏳ Pending |
| Corner widgets | `stained-glass.svg` | Corner benchmark visuals | ⏳ Pending |
| Contributor panels | `scroll-locked.png` | Sealed data icon | ⏳ Pending |

**UI Elements in Vault:**
- `background.png` - Main app background
- `vault-door.png` - Locked tier/achievement icon
- `stained-glass.png` - Corner benchmark "stained glass window"
- `glitch-overlay.png` - Locked content overlay (Matrix aesthetic)
- `cathedral-header.png` - Cathedral header/banner
- `scroll-locked.png` - Sealed scroll icon (contributor data)

**Asset Status:**
- ⏳ **Images pending**: Need to create placeholder UI elements
- ⏳ **Component wiring**: Need to update components to use `UIAssets.get()`

---

## **🔧 Icon Assets** (`/assets/icons/`)

### **Components Using Icons:**

| Component | Icon | Usage | Status |
|-----------|------|-------|--------|
| DNA widgets | `telemetry.png` | Telemetry data icon | ⏳ Pending |
| Corner widgets | `damper.png` | Damper/suspension icon | ⏳ Pending |
| Corner widgets | `corner.png` | Corner mastery icon | ⏳ Pending |
| Achievement widgets | `achievement.png` | Generic achievement icon | ⏳ Pending |
| Lap widgets | `lap.png` | Lap data icon | ⏳ Pending |
| Sector widgets | `sector.png` | Sector marker icon | ⏳ Pending |
| Locked content | `locked.png` | Generic locked icon | ⏳ Pending |
| Unlocked content | `unlocked.png` | Generic unlocked icon | ⏳ Pending |

**Icons in Vault:**
- `telemetry.png`
- `damper.png`
- `corner.png`
- `achievement.png`
- `lap.png`
- `sector.png`
- `locked.png`
- `unlocked.png`

**Asset Status:**
- ⏳ **Images pending**: Need to create icon placeholders
- ⏳ **Component wiring**: Need to update DNA/corner widgets to use `IconAssets.get()`

---

## **👑 Contributor Assets** (`/assets/contributors/`)

### **Components Using Contributor Icons:**

| Component | Icon | Usage | Status |
|-----------|------|-------|--------|
| Contributor profiles | `architect.png` | Platinum Architect icon | ⏳ Pending |
| Contributor profiles | `craftsman.png` | Gold Craftsman icon | ⏳ Pending |
| Contributor profiles | `apprentice.png` | Silver Apprentice icon | ⏳ Pending |
| Contributor profiles | `initiate.png` | Bronze Initiate icon | ⏳ Pending |
| Inner circle | `inner-circle.png` | Inner Circle badge | ⏳ Pending |
| Vault access | `vault-access.png` | Full vault access icon | ⏳ Pending |

**Contributor Icons in Vault:**
- `architect.png`
- `craftsman.png`
- `apprentice.png`
- `initiate.png`
- `inner-circle.png`
- `vault-access.png`

**Asset Status:**
- ⏳ **Images pending**: Need to create contributor tier icons
- ⏳ **Component wiring**: Future contributor dashboard integration

---

## **🔄 Misc Assets** (`/assets/misc/`)

### **Components Using Misc Assets:**

| Component | Asset | Usage | Status |
|-----------|-------|-------|--------|
| Loading states | `loading.gif` | App-wide loading animation | ⏳ Pending |
| Error boundaries | `error.png` | Error state icon | ⏳ Pending |
| Fallbacks | `placeholder.png` | Missing asset fallback | ⏳ Pending |
| Locked overlays | `matrix-code.gif` | Matrix-style code rain | ⏳ Pending |

**Misc Assets in Vault:**
- `loading.gif`
- `error.png`
- `placeholder.png`
- `matrix-code.gif`

**Asset Status:**
- ⏳ **Images pending**: Need to create misc placeholders
- ⏳ **Component wiring**: Error boundaries + fallback logic

---

## **📊 Vault Wiring Status**

### **Completed:**
- ✅ **Track Maps**: All 13 tracks wired through `TrackAssets.getMap()` in `config/track-maps.ts`
- ✅ **Badge SVGs**: All 5 tier badges created (`bronze.svg`, `silver.svg`, `gold.svg`, `platinum.svg`, `architect-of-speed.svg`)
- ✅ **Lore Centralization**: `TIER_LORE` imported from `config/assets.ts` in BadgeGrid
- ✅ **Asset Helpers**: Complete helper system (`TrackAssets`, `BadgeAssets`, `UIAssets`, `IconAssets`, `ContributorAssets`, `MiscAssets`)

### **Pending:**
- ⏳ **AchievementBadge component**: Wire to `BadgeAssets.getTier()`
- ⏳ **UI element images**: Create vault-door, stained-glass, glitch-overlay placeholders
- ⏳ **Icon images**: Create telemetry, damper, corner, achievement icon placeholders
- ⏳ **Contributor images**: Create architect, craftsman, apprentice, initiate tier icons
- ⏳ **Misc images**: Create loading, error, placeholder, matrix-code animations
- ⏳ **DNA widgets**: Wire to `IconAssets` for telemetry/damper/corner icons
- ⏳ **Corner widgets**: Wire to `UIAssets` for stained-glass visuals

---

## **🎯 Next Actions (Priority Order)**

### **High Priority (Core Functionality):**
1. **Copy existing track SVGs** from `/track-maps/` to `/assets/tracks/` (rename to match vault naming)
2. **Wire AchievementBadge** to use `BadgeAssets.getTier()` for tier badges
3. **Create placeholder** for `vault-door.svg` (locked content overlay)

### **Medium Priority (Visual Polish):**
4. **Create icon placeholders** (telemetry, damper, corner, achievement)
5. **Create UI placeholders** (stained-glass, cathedral-header, glitch-overlay)
6. **Update BadgeGrid** to show vault-door icon on locked achievements

### **Low Priority (Future Enhancement):**
7. **Contributor tier icons** (architect, craftsman, apprentice, initiate)
8. **Matrix-style animations** (matrix-code.gif for locked content)
9. **Loading/error states** (loading.gif, error.png, placeholder.png)

---

## **🏛️ Cathedral Philosophy**

> "The Vault is not just a folder—it's the breathing system of the Cathedral. Every component draws from the same sacred structure. Replace an artifact, and the legend transforms instantly."

**Key Principles:**
- **Single Source of Truth**: All asset paths in `config/assets.ts`
- **Type Safety**: Helpers prevent magic strings, enable autocomplete
- **Modular Design**: Drop new image → system adapts, zero code changes
- **Fallback Support**: `getAssetWithFallback()` ensures graceful degradation
- **Lore Consistency**: Mythology flows through centralized `TIER_LORE`

---

**Last Updated**: Phase 2 - Milestone 10 (Step 3 in progress)  
**Vault Status**: 🏛️ **TRACK MAPS BREATHING** 🏛️  
**Next**: Wire badges, create placeholders, complete respiratory system
