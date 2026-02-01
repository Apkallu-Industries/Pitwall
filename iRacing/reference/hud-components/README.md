# HUD Component Reference

Reference implementations harvested from overlay systems.
**These are AngularJS-based** - use as inspiration for React implementations.

## Files

### `DrawHudCanvas.js`

Canvas-based HUD rendering for:

- **RPM Arc** - Animated shift indicator arc
- **Throttle/Brake Bars** - Pedal input visualization  
- **Gear Display** - Current gear with shift animations
- **Speed Display** - Current speed readout

Key patterns:

- Uses smooth interpolation for values (`currentRpmPercentage` → `targetRpmPercentage`)
- Shift animation states: `'none' | 'expand' | 'rotate' | 'shrink'`
- Arc drawing with configurable start/end angles

### `TrackMap.js` + `trackmap.css`

SVG-based track map rendering:

- Draws track outline from waypoint data
- Shows car positions as dots
- Highlights selected driver
- Supports pit lane rendering

Key patterns:

- Uses Snap.svg for SVG manipulation
- Waypoints have `{x, z, type}` where type 0 = track, 1 = pit lane
- Generates SVG path from waypoint coordinates
- Animation for car position updates

---

## Adapting for React

These patterns could be adapted:

```jsx
// React Canvas HUD Example
function RpmArc({ rpmPercent, maxRpm }) {
  const canvasRef = useRef(null);
  
  useEffect(() => {
    const ctx = canvasRef.current.getContext('2d');
    // Draw arc based on rpmPercent...
  }, [rpmPercent]);
  
  return <canvas ref={canvasRef} width={200} height={100} />;
}
```

```jsx
// React SVG Track Map Example
function TrackMapSvg({ waypoints, carPositions }) {
  const pathD = waypoints
    .map((wp, i) => `${i === 0 ? 'M' : 'L'}${wp.z},${wp.x}`)
    .join(' ') + ' Z';
    
  return (
    <svg viewBox="...">
      <path d={pathD} className="track-outline" />
      {carPositions.map(car => (
        <circle key={car.id} cx={car.z} cy={car.x} r={5} />
      ))}
    </svg>
  );
}
```

---
***Reference only - not for direct import*
