// widgets/lmu/LMUTrackMapWidget.tsx
import React, { useEffect, useState, useRef } from 'react';
import { CalibrationPanel } from './CalibrationPanel';
import { FocusableWidget } from '../components/FocusableWidget';
import { getTrackMapConfig } from '../config/track-maps';

interface CarPosition {
  driverName: string;
  position: number;
  carNumber: string;
  carClass: string;
  carPosition: { x: number; y: number; z: number };
  carVelocity: { velocity: number; x: number; y: number; z: number };
  lapDistance: number;
  sector: string;
  pitState: string;
  flag: string;
}

export const LMUTrackMapWidget: React.FC = () => {
  const [cars, setCars] = useState<CarPosition[]>([]);
  const [playerCar, setPlayerCar] = useState<CarPosition | null>(null);
  const [svgLoaded, setSvgLoaded] = useState(false);
  const [currentTrack, setCurrentTrack] = useState<string | null>(null);
  const [trackBounds, setTrackBounds] = useState({
    minX: -578.4, maxX: 708.2, minZ: -1063.4, maxZ: 974.4 // Default: Spa
  });
  const updateCount = useRef(0);
  const svgContainerRef = useRef<HTMLDivElement>(null);

  // Mouse wheel zoom
  const [viewZoom, setViewZoom] = useState(1.0);
  const [viewPanX, _setViewPanX] = useState(0);
  const [viewPanY, _setViewPanY] = useState(0);

  // Detect current track from session info
  useEffect(() => {
    const detectTrack = async () => {
      try {
        const response = await fetch('http://localhost:3012/api/lmu/session/current');
        if (response.ok) {
          const data = await response.json();
          const trackName = data.session?.track_name || data.session?.session_info?.trackName;

          if (trackName && trackName !== currentTrack) {
            console.log('[LMU Track Map] Track detected:', trackName);
            setCurrentTrack(trackName);

            // Load track configuration
            const config = getTrackMapConfig(trackName);
            if (config && config.enabled) {
              console.log('[LMU Track Map] Using config for:', config.name);
              setTrackBounds(config.bounds);
            } else {
              console.warn('[LMU Track Map] No config found for:', trackName);
            }
          }
        }
      } catch (error) {
        console.error('[LMU Track Map] Failed to detect track:', error);
      }
    };

    void detectTrack();
    const interval = setInterval(() => void detectTrack(), 5000); // Check every 5 seconds
    return () => clearInterval(interval);
  }, [currentTrack]);

  // Dynamic SVG path based on current track
  const svgPath = currentTrack
    ? getTrackMapConfig(currentTrack)?.svgPath || '/track-maps/track-circuit-de-spa-francorchamps.svg'
    : '/track-maps/track-circuit-de-spa-francorchamps.svg';

  // Load SVG track background
  useEffect(() => {
    const loadSVG = async () => {
      try {
        const res = await fetch(svgPath);
        if (res.ok) {
          console.log(`✅ Track SVG loaded: ${svgPath}`);
          setSvgLoaded(true);
        } else {
          console.error('❌ Track SVG failed to load:', res.status);
          setSvgLoaded(false);
        }
      } catch (err) {
        console.error('❌ Track SVG fetch error:', err);
        setSvgLoaded(false);
      }
    };
    void loadSVG();
  }, [svgPath]);

  // Fetch live standings every 100ms
  useEffect(() => {
    const fetchStandings = async () => {
      try {
        const response = await fetch('http://localhost:3012/api/lmu/standings');
        if (response.ok) {
          const data: CarPosition[] = await response.json();
          setCars(data);

          // Find player car
          const player = data.find(car => car.driverName === 'Dany Mitchel' || car.position === 1);
          if (player) setPlayerCar(player);

          updateCount.current++;

          // Debug every 50 updates
          if (updateCount.current % 50 === 0) {
            console.log(`[LMU Track Map] Update #${updateCount.current} | ${data.length} cars | Player: ${player?.driverName || 'Not found'}`);
          }
        }
      } catch (error) {
        console.error('[LMU Track Map] Failed to fetch standings:', error);
      }
    };

    const interval = setInterval(fetchStandings, 100); // 10 Hz
    void fetchStandings();

    return () => clearInterval(interval);
  }, []);

  // Transform world coordinates to SVG coordinates
  const worldToSVG = (x: number, z: number): { x: number; y: number } => {
    // Match the EXACT transform from generate-track-geometry-from-db.js
    const bounds = trackBounds;
    const targetSize = 1000;
    const padding = 50;
    const availableSize = targetSize - (padding * 2); // 900

    const width = bounds.maxX - bounds.minX;
    const height = bounds.maxZ - bounds.minZ;

    // Calculate scale to fit within available space while maintaining aspect ratio
    const scale = Math.min(availableSize / width, availableSize / height);

    // Center the track in the viewport
    const scaledWidth = width * scale;
    const scaledHeight = height * scale;
    const offsetX = padding + (availableSize - scaledWidth) / 2;
    const offsetY = padding + (availableSize - scaledHeight) / 2;

    // Transform coordinates (invert Z like in generator)
    let normX = ((x - bounds.minX) * scale) + offsetX;
    let normZ = ((-z - bounds.minZ) * scale) + offsetY;

    // Apply rotation if configured for this track
    const rotation = currentTrack ? (getTrackMapConfig(currentTrack)?.rotation || 0) : 0;
    if (rotation !== 0) {
      const angleRad = (rotation * Math.PI) / 180;
      const cx = targetSize / 2; // Center of 1000x1000 viewBox
      const cy = targetSize / 2;

      const dx = normX - cx;
      const dy = normZ - cy;
      const cos = Math.cos(angleRad);
      const sin = Math.sin(angleRad);

      normX = cx + (dx * cos - dy * sin);
      normZ = cy + (dx * sin + dy * cos);
    }

    return { x: normX, y: normZ };
  };

  const getClassColor = (carClass: string): string => {
    const colors: Record<string, string> = {
      'Hypercar': '#ef4444',
      'LMP2': '#3b82f6',
      'LMGT3': '#22c55e',
      'GTE': '#f59e0b'
    };
    return colors[carClass] || '#94a3b8';
  };

  const getSpeedColor = (velocity: number): string => {
    const speedKmh = velocity * 3.6;
    if (speedKmh < 100) return '#22c55e'; // Green
    if (speedKmh < 200) return '#eab308'; // Yellow
    return '#ef4444'; // Red
  };

  // Mouse wheel zoom handler - only works when widget is focused
  const handleWheel = (isFocused: boolean) => (e: React.WheelEvent) => {
    // Only zoom if widget is focused (clicked) OR holding Shift/Alt
    if (!isFocused && !e.shiftKey && !e.altKey) {
      return; // Let the page scroll normally
    }

    e.preventDefault();
    e.stopPropagation();
    const delta = e.deltaY > 0 ? 0.9 : 1.1; // Zoom out / Zoom in
    setViewZoom(prev => Math.max(0.5, Math.min(5.0, prev * delta)));
  };

  // Click to focus widget - REMOVED (handled by FocusableWidget)
  const handleClick = () => {
    // No-op - FocusableWidget handles focus
  };

  // Calculate adjusted viewBox based on zoom
  const getViewBox = () => {
    const baseViewBox = { x: 0, y: 0, width: 1000, height: 1000 };
    const scale = 1 / viewZoom; // Inverse because smaller viewBox = more zoom

    const centerX = baseViewBox.x + baseViewBox.width / 2;
    const centerY = baseViewBox.y + baseViewBox.height / 2;

    const newWidth = baseViewBox.width * scale;
    const newHeight = baseViewBox.height * scale;

    return {
      x: centerX - newWidth / 2 + viewPanX,
      y: centerY - newHeight / 2 + viewPanY,
      width: newWidth,
      height: newHeight
    };
  };

  const viewBox = getViewBox();

  if (cars.length === 0) {
    return (
      <FocusableWidget title="TRACK MAP" toggleKey="m">
        {() => (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <div className="text-4xl mb-2">🗺️</div>
              <div className="text-sm text-text-tertiary">Waiting for telemetry...</div>
            </div>
          </div>
        )}
      </FocusableWidget>
    );
  }

  return (
    <FocusableWidget
      title="TRACK MAP"
      info={`${currentTrack || 'Detecting...'} • ${cars.length} cars • ${viewZoom.toFixed(1)}x`}
      toggleKey="m"
    >
      {(isFocused) => (
        <div
          ref={svgContainerRef}
          className="h-full bg-surface-3 rounded overflow-hidden relative"
          onWheel={handleWheel(isFocused)}
          onClick={handleClick}
          style={{ cursor: isFocused ? 'crosshair' : 'pointer' }}
        >
          {/* Track name display */}
          {currentTrack && (
            <div className="absolute top-2 left-2 z-10 px-3 py-1 bg-black/60 rounded text-xs text-white font-semibold">
              {currentTrack}
            </div>
          )}

          {/* SVG status indicator */}
          {!svgLoaded && currentTrack && (
            <div className="absolute top-2 right-2 z-10 px-3 py-1 bg-red-500/80 rounded text-xs text-white font-semibold">
              ⚠️ No map available
            </div>
          )}

          {/* Track SVG background */}
          {svgLoaded && (
            <div className="absolute inset-0 w-full h-full pointer-events-none">
              <img
                src={svgPath}
                alt={`Track map - ${currentTrack || 'Unknown'}`}
                className="w-full h-full object-contain opacity-40"
                style={{
                  filter: 'brightness(0.6) contrast(1.2)',
                  transform: currentTrack ? `rotate(${getTrackMapConfig(currentTrack)?.rotation || 0}deg)` : 'none'
                }}
              />
            </div>
          )}

          <svg
            viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
            className="absolute inset-0 w-full h-full"
            preserveAspectRatio="xMidYMid meet"
          >
            {/* Grid background (subtle) */}
            <defs>
              <pattern id="grid-lmu" width="50" height="50" patternUnits="userSpaceOnUse">
                <path d="M 50 0 L 0 0 0 50" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="0.5" />
              </pattern>
            </defs>
            <rect x="17.64" y="1.14" width="1575.01" height="996.64" fill="url(#grid-lmu)" />

            {/* Cars */}
            {cars.map((car, idx) => {
              // Use X/Z world coordinates (this works correctly)
              const pos = worldToSVG(car.carPosition.x, car.carPosition.z);
              const isPlayer = car === playerCar;
              const isPitting = car.pitState !== 'None';
              const speedColor = getSpeedColor(car.carVelocity.velocity);
              const classColor = getClassColor(car.carClass);

              return (
                <g key={idx}>
                  {/* Car dot */}
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={isPlayer ? 8 : isPitting ? 4 : 6}
                    fill={speedColor}
                    stroke={isPlayer ? '#facc15' : classColor}
                    strokeWidth={isPlayer ? 3 : 1}
                    opacity={isPitting ? 0.4 : 1}
                  />

                  {/* Position number */}
                  <text
                    x={pos.x}
                    y={pos.y - 12}
                    fontSize="10"
                    fill={isPlayer ? '#facc15' : '#ffffff'}
                    textAnchor="middle"
                    fontWeight={isPlayer ? 'bold' : 'normal'}
                  >
                    {car.position}
                  </text>

                  {/* Player name tag */}
                  {isPlayer && (
                    <text
                      x={pos.x}
                      y={pos.y + 20}
                      fontSize="9"
                      fill="#facc15"
                      textAnchor="middle"
                      fontWeight="bold"
                    >
                      YOU
                    </text>
                  )}

                  {/* Speed label for top 5 */}
                  {car.position <= 5 && !isPitting && (
                    <text
                      x={pos.x + 15}
                      y={pos.y + 3}
                      fontSize="8"
                      fill={speedColor}
                      textAnchor="start"
                    >
                      {Math.round(car.carVelocity.velocity * 3.6)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Legend */}
          <div className="absolute bottom-2 left-2 right-2 grid grid-cols-3 gap-2 text-xs text-text-tertiary bg-black/50 p-2 rounded">
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full bg-red-600"></div>
              <span>Hypercar</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full bg-blue-600"></div>
              <span>LMP2</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full bg-green-600"></div>
              <span>LMGT3</span>
            </div>
          </div>
        </div>
      )}
    </FocusableWidget>
  );
};

// Export calibration panel for dev mode (rendered outside FocusableWidget)
const LMUTrackMapWithCalibration: React.FC = () => {
  const DEV_MODE = import.meta.env.VITE_DEV_MODE === 'true';
  const [showCalibration, setShowCalibration] = useState(false); // Start hidden
  const [rotation, setRotation] = useState(0);
  const [scaleX, setScaleX] = useState(1.0);
  const [scaleY, setScaleY] = useState(1.0);
  const [zoom, setZoom] = useState(1.0);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);

  return (
    <>
      <LMUTrackMapWidget />

      {/* DEV MODE: Toggle Button */}
      {DEV_MODE && (
        <button
          onClick={() => setShowCalibration(!showCalibration)}
          className="fixed top-4 right-4 z-50 px-4 py-2 bg-green-500 hover:bg-green-600 text-white font-bold rounded-lg shadow-lg transition-colors"
          style={{ zIndex: 9999 }}
        >
          {showCalibration ? '✕ Hide Calibration' : '⚙️ Show Calibration'}
        </button>
      )}

      {/* DEV MODE: Calibration Panel */}
      {DEV_MODE && showCalibration && (
        <CalibrationPanel
          rotation={rotation}
          scaleX={scaleX}
          scaleY={scaleY}
          zoom={zoom}
          offsetX={offsetX}
          offsetY={offsetY}
          onChangeRotation={setRotation}
          onChangeScaleX={setScaleX}
          onChangeScaleY={setScaleY}
          onChangeZoom={setZoom}
          onChangeOffsetX={setOffsetX}
          onChangeOffsetY={setOffsetY}
          onReset={() => {
            setRotation(0);
            setScaleX(1.0);
            setScaleY(1.0);
            setZoom(1.0);
            setOffsetX(0);
            setOffsetY(0);
          }}
          onCopyConfig={() => {
            const config = {
              spa: {
                rotation,
                scaleX: Number(scaleX.toFixed(3)),
                scaleY: Number(scaleY.toFixed(3)),
                zoom: Number(zoom.toFixed(2)),
                offsetX,
                offsetY,
              },
            };
            void navigator.clipboard.writeText(JSON.stringify(config, null, 2));
            console.log('✅ Track config copied to clipboard:', config);
          }}
        />
      )}
    </>
  );
};

export default LMUTrackMapWithCalibration;
