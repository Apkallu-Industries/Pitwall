# Track Map Calibration Guide

## Dev Mode Setup

1. **Enable Dev Mode** - Already set in `.env`:

   ```env
   VITE_DEV_MODE=true
   ```

2. **Restart Vite** if running:

   ```powershell
   npm run dev
   ```

3. **Calibration Panel** will appear in top-right corner with green border when viewing the LMU Track Map widget.

## Calibration Controls

### 🎛️ Available Sliders

- **Rotation (0-360°)**: Rotate the entire coordinate system
  - Start at 119° (current best estimate)
  - Adjust until cars align with track direction
  
- **Scale X (0.5-2.0)**: Stretch/shrink horizontally
  - Start at 1.0 (no scaling)
  - >1.0 = wider, <1.0 = narrower
  
- **Scale Y (0.5-2.0)**: Stretch/shrink vertically
  - Start at 1.0 (no scaling)
  - >1.0 = taller, <1.0 = shorter
  
- **Zoom (0.5-2.5x)**: Overall map zoom
  - Start at 1.0 (100%)
  - Centers around SVG midpoint
  
- **Offset X (-500 to +500px)**: Shift entire map horizontally
  - Positive = right, negative = left
  
- **Offset Y (-500 to +500px)**: Shift entire map vertically
  - Positive = down, negative = up

### 🔘 Action Buttons

- **Reset**: Returns all values to defaults (rotation=119, all else=1.0/0)
- **Copy Config**: Copies final calibration JSON to clipboard

## Calibration Workflow

### Step 1: Get Rotation Right

1. Start a session at Spa-Francorchamps in LMU
2. Drive a lap to populate telemetry
3. Adjust **Rotation** slider until cars follow track shape
4. Use SVG's North marker (upper-left compass) as reference

### Step 2: Fix Scale

1. Check if cars are too wide/narrow → adjust **Scale X**
2. Check if cars are too tall/short → adjust **Scale Y**
3. Look at long straights (Kemmel) for horizontal scale
4. Look at tight sections (Bus Stop) for vertical scale

### Step 3: Adjust Zoom

1. If entire track is too big/small → adjust **Zoom**
2. Keeps everything proportional
3. Centers zoom on SVG midpoint

### Step 4: Fine-tune Position

1. If cars are offset but correctly shaped → adjust **Offset X/Y**
2. Small adjustments (10-20px at a time)
3. Check multiple track sections (Eau Rouge, Pouhon, Blanchimont)

### Step 5: Save Configuration

1. Click **Copy Config** button
2. Paste into `widgets/lmu/trackTransforms.ts` under `spa` entry
3. Values will persist for all users in production builds

## Testing Alignment

### Reference Points at Spa

- **Eau Rouge/Raidillon**: Steep uphill chicane - test vertical scale
- **Kemmel Straight**: Long straight - test horizontal scale & rotation
- **Pouhon**: Fast left-hander - test overall alignment
- **Bus Stop**: Tight chicane before finish - test precision

### What Good Alignment Looks Like

✅ Cars sit ON the track outline (not beside it)  
✅ Direction of travel matches track direction  
✅ Cars follow track shape in all sections  
✅ No "sliding" or offset in tight corners  

## Production Deployment

Once calibrated:

1. **Copy final values** from calibration panel
2. **Paste into** `widgets/lmu/trackTransforms.ts`:

   ```typescript
   spa: {
     rotation: 119,      // Your calibrated value
     scaleX: 1.05,       // Your calibrated value
     scaleY: 0.98,       // Your calibrated value
     zoom: 1.0,          // Your calibrated value
     offsetX: -20,       // Your calibrated value
     offsetY: 15,        // Your calibrated value
   }
   ```

3. **Set `VITE_DEV_MODE=false`** in `.env` (or remove line)
4. **Rebuild** for production: `npm run build`
5. Calibration panel will be hidden for all users

## Adding More Tracks

Repeat the process for each new circuit:

1. Copy the correct SVG to `public/track-maps/{track-name}.svg`
2. Run calibration workflow in dev mode
3. Add new entry to `trackTransforms.ts`:

   ```typescript
   nurburgring: {
     rotation: 15,
     scaleX: 1.0,
     scaleY: 1.0,
     zoom: 1.0,
     offsetX: 0,
     offsetY: 0,
   }
   ```

4. Update widget to load correct SVG based on track name

## Troubleshooting

**Panel doesn't appear**:

- Check `.env` has `VITE_DEV_MODE=true`
- Restart Vite dev server
- Clear browser cache

**Cars still offset after all adjustments**:

- Verify SVG dimensions match viewBox (1415.79 × 875.30 for Spa)
- Check telemetry is updating (car count should change)
- Try Reset button and start calibration fresh

**Transform feels "wrong"**:

- Rotation should be primary adjustment
- Scale should be subtle (usually 0.95-1.05)
- Zoom should be minimal (0.8-1.2)
- Offsets should be last resort (<100px)

## Notes

- Only you (developer) will see the calibration panel
- Contributors and users will only see the final baked transforms
- Each track needs separate calibration
- Save your work frequently using Copy Config button!
