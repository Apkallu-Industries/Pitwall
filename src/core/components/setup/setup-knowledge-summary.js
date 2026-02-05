/**
 * Condensed Racing Setup Knowledge for LLM Context
 * Extracted from Tim McArthur's "Learn to Setup Your Race Car"
 */

export const RACING_SETUP_KNOWLEDGE_SUMMARY = `
## SETUP FUNDAMENTALS

### UNDERSTEER FIXES (Car won't turn in)
- Soften front springs (-50 to -100 N/mm)
- Stiffen rear ARB (+2 to +4 clicks)
- Increase front ride height (+2-3mm)
- Add front downforce/wing angle
- Soften front bump dampers
- Reduce front toe-out

### OVERSTEER FIXES (Rear stepping out)
- Soften rear springs (-50 to -100 N/mm)
- Stiffen front ARB (+2 to +4 clicks)
- Lower rear ride height (-2-3mm)
- Add rear downforce/wing angle
- Soften rear bump dampers
- Increase rear toe-in

### CORNER PHASES

**Entry Understeer:**
- Check brake bias (shift rearward 1-2%)
- Soften front rebound damping
- Increase front bump stop range
- Reduce front ARB stiffness

**Mid-Corner Understeer:**
- Soften front springs
- Reduce front ride height
- Increase front wing

**Exit Understeer:**
- Reduce rear differential preload
- Soften rear bump dampers
- Increase throttle map progressivity

**Entry Oversteer:**
- Check brake bias (shift forward 1-2%)
- Stiffen rear rebound damping
- Increase rear bump stop range

**Mid-Corner Oversteer:**
- Soften rear springs
- Increase rear ride height
- Reduce rear wing (if traction allows)

**Exit Oversteer (Power Oversteer):**
- Reduce differential lock on power
- Soften rear bump damping
- Increase rear wing for traction
- Check TC settings if available

### SPRING RATES
- Stiffer = faster weight transfer, more responsive, less mechanical grip
- Softer = slower weight transfer, more forgiving, better mechanical grip
- Front stiffer than rear = understeer tendency
- Rear stiffer than front = oversteer tendency

### ANTI-ROLL BARS (ARBs/Sway Bars)
- Stiffer front ARB = more understeer
- Stiffer rear ARB = more oversteer
- ARBs affect weight transfer SPEED, not total transfer
- Use ARBs for fine-tuning after springs are set

### DAMPERS (SHOCK ABSORBERS)
- Bump (compression) = controls suspension compression speed
- Rebound (extension) = controls suspension extension speed
- Stiffer bump = less bottoming, harsher over bumps
- Stiffer rebound = slower weight transfer recovery

### BRAKE BIAS
- More front = understeer on entry, better stopping power
- More rear = oversteer on entry, risk of lockup
- Typical range: 52-58% front
- Adjust based on corner entry behavior

### DIFFERENTIAL
- Higher preload = more stability, less rotation
- Power lock = affects throttle-on handling
- Coast lock = affects trail-braking behavior
- More lock = more stable but can cause understeer

### TYRE PRESSURES
- Lower pressure = more grip, more wear, more heat
- Higher pressure = less grip, less wear, less heat
- Optimal: 27-28 PSI hot (varies by tire compound)
- Adjust to achieve even wear across tread

### CAMBER
- Negative camber = better cornering grip
- Too much = inner edge wear, straight-line instability
- Front: -3.0° to -4.0° typical
- Rear: -2.5° to -3.5° typical

### TOE
- Toe-in = stability, reduces turn-in
- Toe-out = sharper turn-in, less stable
- Front: slight toe-out for response (0 to -0.1°)
- Rear: slight toe-in for stability (0.1° to 0.2°)
`;
