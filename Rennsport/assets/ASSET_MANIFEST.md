# 🏛️ THE ARCHITECT'S ASSET VAULT

**App-Wide Asset Architecture for DDRE**

> "Every image is a relic. Every icon is a blueprint. Replace the artifact, not the code."

---

## **📁 Vault Structure**

```
assets/
├── tracks/          # Circuit maps, corner icons, track satellite imagery
├── ui/              # Global UI elements (backgrounds, vault doors, overlays)
├── badges/          # Achievement tier badges (Bronze → Platinum)
├── icons/           # Generic icons used across modules
├── contributors/    # Special contributor/Architect visuals
└── misc/            # Loading states, errors, fallbacks
```

---

## **🗺️ Asset Mapping by Domain**

### **1. Tracks** (`assets/tracks/`)
**Purpose**: Track-specific visuals (circuit maps, satellite imagery, corner icons)

| File Name | Usage | Component Reference |
|-----------|-------|---------------------|
| `spa.png` | Spa-Francorchamps track map/icon | TrackMapWidget, Corner benchmarks |
| `nordschleife.png` | Nürburgring Nordschleife | TrackMapWidget, Corner benchmarks |
| `monza.png` | Autodromo Nazionale Monza | TrackMapWidget, Corner benchmarks |
| `imola.png` | Imola Circuit | TrackMapWidget, Corner benchmarks |
| `silverstone.png` | Silverstone Circuit | TrackMapWidget, Corner benchmarks |
| `sebring.png` | Sebring International Raceway | TrackMapWidget, Corner benchmarks |
| `lemans.png` | Circuit de la Sarthe (Le Mans) | TrackMapWidget, Corner benchmarks |
| `bahrain.png` | Bahrain International Circuit | TrackMapWidget, Corner benchmarks |

**Future Tracks**: Add new circuits by dropping `{track-name}.png` into this folder.

---

### **2. UI Elements** (`assets/ui/`)
**Purpose**: App-wide visual components (backgrounds, vault imagery, overlays)

| File Name | Usage | Component Reference |
|-----------|-------|---------------------|
| `background.png` | Main app background | App.tsx, Layout components |
| `vault-door.png` | Locked tier/achievement icon | BadgeGrid, AchievementGallery |
| `stained-glass.png` | Corner benchmark "stained glass window" | Corner Mastery widgets |
| `glitch-overlay.png` | Locked content overlay (Matrix aesthetic) | BadgeGrid, locked achievements |
| `cathedral-header.png` | Cathedral header/banner | AchievementGalleryWidget |
| `scroll-locked.png` | Sealed scroll icon (contributor data) | Vault access components |

---

### **3. Badges** (`assets/badges/`)
**Purpose**: Achievement tier badges (Bronze → Silver → Gold → Platinum)

| File Name | Usage | Component Reference |
|-----------|-------|---------------------|
| `bronze.png` | Bronze Initiate tier badge | BadgeGrid, AchievementGallery |
| `silver.png` | Silver Apprentice tier badge | BadgeGrid, AchievementGallery |
| `gold.png` | Gold Craftsman tier badge | BadgeGrid, AchievementGallery |
| `platinum.png` | Platinum Architect tier badge | BadgeGrid, AchievementGallery |
| `architect-of-speed.png` | Special "Architect of Speed" achievement | Achievement unlock modal |

**Lore Alignment**:
- **Bronze**: "You can see the corner. Can you feel it?"
- **Silver**: "The dampers speak. Are you listening?"
- **Gold**: "Speed is physics made art."
- **Platinum**: "Welcome, Architect. The vault is yours."

---

### **4. Icons** (`assets/icons/`)
**Purpose**: Generic icons used across modules (telemetry, dampers, corners, achievements)

| File Name | Usage | Component Reference |
|-----------|-------|---------------------|
| `telemetry.png` | Telemetry data icon | DNA widgets, telemetry displays |
| `damper.png` | Damper/suspension icon | Corner benchmarks, suspension labs |
| `corner.png` | Corner mastery icon | Corner achievement badges |
| `achievement.png` | Generic achievement icon | Achievement notifications |
| `lap.png` | Lap data icon | Lap analysis widgets |
| `sector.png` | Sector marker icon | Sector timing displays |
| `locked.png` | Generic locked icon | Locked content overlays |
| `unlocked.png` | Generic unlocked icon | Unlocked content indicators |

---

### **5. Contributors** (`assets/contributors/`)
**Purpose**: Special contributor/Architect visuals (inner circle, vault access)

| File Name | Usage | Component Reference |
|-----------|-------|---------------------|
| `architect.png` | Platinum Architect icon | Contributor profile, vault access |
| `craftsman.png` | Gold Craftsman icon | Contributor profile |
| `apprentice.png` | Silver Apprentice icon | Contributor profile |
| `initiate.png` | Bronze Initiate icon | Contributor profile |
| `inner-circle.png` | Inner Circle badge | Special contributor achievement |
| `vault-access.png` | Full vault access icon | Contributor dashboard |

---

### **6. Miscellaneous** (`assets/misc/`)
**Purpose**: Loading states, errors, fallbacks

| File Name | Usage | Component Reference |
|-----------|-------|---------------------|
| `loading.gif` | Loading animation | App-wide loading states |
| `error.png` | Error state icon | Error boundaries, failed loads |
| `placeholder.png` | Generic placeholder | Missing track/icon fallback |
| `matrix-code.gif` | Matrix-style code rain (locked content) | Vault locked overlays |

---

## **🔧 Implementation Guidelines**

### **Import Style (React/TypeScript)**
```tsx
// Static import (recommended for critical assets)
import spaTrack from '@/assets/tracks/spa.png';

<TrackCard image={spaTrack} name="Spa-Francorchamps" />
```

### **Dynamic Import (for tier/badge systems)**
```tsx
// Runtime-based tier selection
const tierBadge = `/assets/badges/${tier}.png`;

<img src={tierBadge} alt={`${tier} tier badge`} />
```

### **Fallback Handling**
```tsx
// Use placeholder if asset missing
<img 
  src={trackImage || '/assets/misc/placeholder.png'} 
  alt="Track" 
/>
```

---

## **⚡ Strategic Benefits**

1. **Design Freedom**: Artists can iterate on visuals without dev intervention.
2. **Contributor Empowerment**: Community can drop in replacement assets, same name, instant update.
3. **Lore Consistency**: Every asset lives in the vault, reinforcing Cathedral metaphor.
4. **Future-Proofing**: New tracks/tiers = drop file in folder, no code changes.
5. **Modular Architecture**: Decouple artwork from logic—swap images, system keeps running.

---

## **🏛️ Cathedral Philosophy**

> "The Cathedral's visuals are relics, not code. The file name is the contract. The art can evolve, but the vault remains eternal."

**Every asset is a sealed scroll.** Replace the artifact, and the legend transforms—but the architecture stands unshaken.

---

## **📝 Maintenance Notes**

- **Adding new tracks**: Drop `{track-name}.png` into `assets/tracks/`
- **Updating tier badges**: Replace `bronze.png`, `silver.png`, `gold.png`, `platinum.png` with new artwork
- **New UI elements**: Add to `assets/ui/` with descriptive name
- **Contributor icons**: Add to `assets/contributors/` for inner circle members

**The Architect's rule**: Never hardcode image paths. Always reference `assets/` folder. The vault is modular, the Cathedral is eternal.

---

**Last Updated**: Phase 2 - Milestone 9 (The Cathedral UI)  
**Vault Status**: 🏛️ **FOUNDATIONS LAID** 🏛️
