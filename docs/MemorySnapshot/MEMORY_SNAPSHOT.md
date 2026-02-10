# 🧠 Cathedral Memory Snapshot
**Date**: January 19, 2026  
**Purpose**: A comprehensive snapshot for future contributors joining the DDRE journey

---

## What is DDRE?

**Data Driven Race Engineer** — A sovereign intelligence platform that federates six racing simulators under one unified cockpit. It's not a launcher. It's a **Cathedral Intelligence Terminal**.

### Supported Simulators (The Six Realms)
| ID | Name | Adapter Type | Status |
|----|------|--------------|--------|
| `iracing` | iRacing | Shared Memory + SDK | Production |
| `pmr` | Project Motor Racing | UDP Multicast | Production |
| `acc` | Assetto Corsa Competizione | Shared Memory | Production |
| `acevo` | Assetto Corsa EVO | Shared Memory | Production |
| `lmu` | Le Mans Ultimate | Shared Memory | Production |
| `rennsport` | Rennsport | Shared Memory | In Progress |

---

## Architecture Overview

```
┌────────────────────────────────────────────────────────────────┐
│                        ELECTRON MAIN                            │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐  │
│  │ Game Registry│  │ Adapter Pool │  │ Session Engine       │  │
│  │ (6 islands)  │  │ (per-sim)    │  │ (Lap Scoring, DNA)   │  │
│  └──────────────┘  └──────────────┘  └──────────────────────┘  │
├────────────────────────────────────────────────────────────────┤
│                        BACKEND (api.cjs)                        │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐  │
│  │ Router       │  │ Telemetry    │  │ Cathedral Loop       │  │
│  │ (IPC Bridge) │  │ (60Hz)       │  │ (Real-time scoring)  │  │
│  └──────────────┘  └──────────────┘  └──────────────────────┘  │
├────────────────────────────────────────────────────────────────┤
│                        FRONTEND (React)                         │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐  │
│  │ Launcher     │  │ Dashboard    │  │ Sovereign Workspace  │  │
│  │ (Switchboard)│  │ (Main Hub)   │  │ (Per-sim telemetry)  │  │
│  └──────────────┘  └──────────────┘  └──────────────────────┘  │
└────────────────────────────────────────────────────────────────┘
```

---

## Key Directory Structure

```
c:\Dev\DDRE\
├── backend/                 # Node.js backend services
│   ├── api.cjs             # Main API server
│   ├── router.cjs          # IPC and telemetry routing
│   ├── services/           # Business logic services
│   └── adapters/           # Per-sim telemetry adapters
├── electron/                # Electron main process
│   ├── main.cjs            # Entry point
│   └── preload.cjs         # IPC bridge
├── src/                     # React frontend
│   ├── pages/              # Main views (Launcher, Dashboard)
│   ├── core/               # Shared UI components
│   │   ├── components/     # Reusable components
│   │   └── session-intel/  # Session analysis widgets
│   ├── sims/               # Per-sim templates and widgets
│   │   ├── ACC/
│   │   ├── ACE/
│   │   ├── iRacing/
│   │   ├── LMU/
│   │   ├── PMR/
│   │   └── Rennsport/
│   └── utils/              # Utility functions
├── shared/                  # Code shared between processes
│   ├── services/           # Shared services
│   └── workers/            # Background workers
└── docs/                    # Documentation
    ├── MemorySnapshot/     # This folder
    ├── automation/         # Automation playbooks
    └── walkthroughs/       # Feature walkthroughs
```

---

## Scoring System

### Per-Game Score (0-600)
Based on the **5-Axis DNA Model**:
1. **Braking Control** (0-100)
2. **Steering Discipline** (0-100)
3. **Throttle Discipline** (0-100)
4. **Consistency** (0-100)
5. **Adaptability** (0-100)

Formula: `(Sum of 5 axes) × 1.2 = Score (max 600)`

### Rank Thresholds
| Rank | Min Score | Visual |
|------|-----------|--------|
| Rookie | 0 | Grey outline |
| Bronze | 240 | Orange cup |
| Silver | 360 | Slate cup |
| Gold | 450 | Amber cup |
| Platinum | 540 | Cyan cup |
| Cathedral | 588 | Purple particles |

### Collective Score
- Sum of all per-game scores
- **Polymath Bonus**: +50 points per additional sim played
- **Levels**: Novice → Adept → Polymath → Sovereign

---

## Key Components (January 2026)

### Launcher (Sovereign Switchboard)
- `src/pages/Launcher.jsx` — Main launcher view
- `GlobalStatsHeader` — Stats bar with CollectiveScorePanel
- `GameCard` — Per-sim card with RankCup
- `StatCardCompact` — Compressed stat display

### Scoring Components
- `src/core/components/dashboard/RankCup.jsx` — Trophy icon per game
- `src/core/components/dashboard/CollectiveScorePanel.jsx` — Radial 6-segment arc
- `src/core/components/dashboard/CollectiveBadge.jsx` — Header badge
- `src/utils/scoreCalculation.js` — All scoring logic

### Dashboard
- `src/pages/Dashboard.jsx` — Main hub
- `src/core/components/dashboard/DriverRatingPlate.jsx` — Sim-specific score
- `src/core/session-intel/DriverProgression.jsx` — Sovereign Standing panel

---

## The Cathedral Loop

The real-time telemetry processing pipeline:

```
Sim → Adapter → Router → Session Engine → Lap Scorer → DNA → UI
       ↓                      ↓              ↓
    60Hz raw          Lap detection    5-axis scoring
    telemetry         Zone tracking    Skill evaluation
```

**Contract**: Every adapter must emit `UnifiedTelemetrySample` with:
- `speed`, `rpm`, `gear`
- `throttle`, `brake`, `steering`
- `lapTime`, `lapNumber`, `lapDistPct`
- `tyrePressures`, `tyreTemps`
- `gForces`, `position`

---

## How to Run

```bash
# Development (Electron + Vite)
npm run dev:desktop

# Backend only
npm run backend

# Build for production
npm run package
```

---

## What's Next

1. **Score Persistence** — Save scores to database after sessions
2. **Rank Animations** — Bronze→Silver transitions with effects
3. **Collective Milestones** — Badges for 3/6, 6/6 mastery
4. **Rennsport Adapter** — Complete the 6th realm

---

*This snapshot was created to help future contributors understand the Cathedral's architecture. Welcome to the journey.*

*— Forged in the Cathedral, January 19, 2026*
