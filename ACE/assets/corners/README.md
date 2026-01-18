# Corner SVG Assets (Nordschleife)

Place your Nordschleife corner SVGs here.

Naming convention:

- kebab-case ids matching metadata and registry, e.g.:
  - flugplatz.svg
  - schwedenkreuz.svg
  - adenauer-forst.svg
  - karussell-entry.svg

Requirements:

- ViewBox 0 0 120 120
- No embedded text (use paths/shapes)
- Single-stroke visuals preferred (stroke: currentColor; stroke-width: 4; fill: none)

This folder is auto-scanned at build time by `data/cornerSvgRegistry.ts`. After adding files, reload the app to see them in the grid.
