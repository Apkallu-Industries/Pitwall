# MoTeC‑style Telemetry Widgets Implementation

## Goal Description
Add a suite of MoTeC‑style telemetry widgets to the DDRE application, placed under `DDRE/PMR/ui`. The widgets will consume the live telemetry stream already provided by `LiveTelemetry` and render data using the existing `uPlot` library with a MoTeC‑inspired dark‑glass aesthetic.

## User Review Required
- Confirm the default set of widgets to be enabled on first load.
- Approve the order in which widgets appear in the selector UI.
- Approve the naming of the new Dashboard tab (e.g., "Telemetry Widgets").

## Proposed Changes
### Files to Add
- `PMR/ui/SuspensionWidget.jsx` – four mini‑line charts (compression & rebound per wheel).
- `PMR/ui/TelemetryWidgetSelector.jsx` – UI for toggling widgets on/off, persisting layout in `localStorage`.
- `PMR/ui/WidgetContainer.jsx` – wrapper that renders selected widgets in a responsive grid.

### Files to Modify
- `PMR/ui/widgetRegistry.cjs` – add entry for `suspension`.
- `src/pages/Dashboard.jsx` – add a new tab (`TabsTrigger value="widgets"`) and render `WidgetContainer`.
- `src/components/telemetry/LiveTelemetry.jsx` – forward the raw telemetry sample to `WidgetContainer` via a new prop `onTelemetryUpdate` (already exists, just ensure it passes through).

## Verification Plan
### Automated Tests
- Run `npm run dev:desktop` and verify that the new tab appears and widgets render without console errors.
- Use a mock telemetry payload (via the existing backend) to ensure each widget updates live data.

### Manual Verification
- Launch the app, start a PMR session, open the "Telemetry Widgets" tab and confirm:
  1. Brake‑Throttle Trace shows live curves.
  2. G‑Meter displays G‑forces.
  3. Suspension widget shows four wheel graphs.
  4. Selector UI can enable/disable each widget and persists after a page reload.
