# iRacing SVG Track Maps (Local Imports)

Drop official or community-provided SVG track outline files here to import them into the central Track Atlas.

Run:

```powershell
npm run -s atlas:import:iracing -- "assets/iracing-svgs"
```

Use `--force` to overwrite existing entries:

```powershell
npm run -s atlas:import:iracing -- "assets/iracing-svgs" --force
```

Notes:

- The importer recursively scans this folder for `.svg` files.
- The track id is derived from the filename; the name is taken from the `<title>` tag if present, otherwise from the filename.
- A simple layout heuristic looks for tokens like GP, National, Indy in folder or filename.
- The atlas file path honors `TRACK_ATLAS_PATH`; otherwise `database/track-atlas.json`.
