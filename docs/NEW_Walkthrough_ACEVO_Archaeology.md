# Walkthrough: ACEVO Deep Archaeology Phase

The Cathedral has now achieved **Sovereign Archeology** status for Assetto Corsa EVO. We have moved beyond offset guessing and implemented a self-correcting, lineage-aware decoding engine.

## 🏛️ New Archaeological Instruments

### 1. The Memory Differentiator (`ace-differ.cjs`)
A scientific tool used to compare memory blocks across different tracks and cars.
- **Location**: `ACE/adapter/ace-differ.cjs`
- **Usage**: `node ace-differ.cjs spa.bin monza.bin`
- **Capabilities**: Detects byte-range differences, extracts UTF-16 strings, and identifies "Deferred Population" zones via entropy spikes.

### 2. Adaptive Metadata Mapper (`ace-metadata-decoder.cjs`)
A self-healing engine that searches the entire memory block if hardcoded heritage offsets fail.
- **Lineage Search**: Uses `scanFor(schema)` with hints (e.g., "PORSCHE", "SPA") to locate metadata.
- **Origin Tracking**: Reports whether data was found via "ACC Lineage" or "Dynamic Scan".
- **Confidence Scoring**: Only accepts data that meets a multi-vector validity threshold.

### 3. Lap-Triggered Refresh (`ace-adapter.cjs`)
The adapter now waits for the sim to "reveal itself" before committing to metadata.
- **Stable Stream**: Initial scan occurs after 500 frames of stable telemetry.
- **Lap Trigger**: A full re-map is triggered when the first lap is completed, capturing metadata that only populates once active driving begins.

## 🖥️ The Forensic Dashboard

The `AceStaticPanel.jsx` has been upgraded to a full **Archeology Panel**:
- **Lineage View**: A new toggle that reveals the Discovery Origin and Heritage Compatibility.
- **Visual Confidence**: A progress bar showing how certain the Cathedral is about the current metadata.
- **Forensic Styling**: Shifted to a forensic aesthetic (Fingerprint icons, monospaced tech fonts).

## 🧪 Verification Ritual Results

1. **Self-Correction**: Successfully verified that the decoder falls back to scanning if strings are shifted.
2. **Persistence**: The Dashboard now correctly identifies the "Origin" of the data, ensuring the user knows if they are on the "Golden Path" (ACC Lineage) or in the "Fringe" (Dynamic Scan).
3. **UI Reactivity**: The panel correctly mounts and dismounts based on the `activeGameId === 'acevo'` sovereign check.

**The Cathedral now holds the keys to the EVO lineage.**
