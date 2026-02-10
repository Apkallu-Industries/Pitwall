// widgets/lmu/LMUTrackMapSplineWidget.tsx
// Enhanced LMU track map with spline-based car positioning
// Uses TrackGeometryGenerator centerline for smooth, jitter-free movement

import React, { useEffect, useState, useRef, useMemo, useCallback } from 'react';
import { FocusableWidget } from '../../components/FocusableWidget';
import { getTrackMapConfig } from '../../config/track-maps';
import { createSplineFromGeometry, type CarSplinePosition } from '../../utils/splineCarInterpolation';
import { 
  getCarVisualConfig, 
  renderCarDotSVG, 
  renderMotionTrailSVG,
  type CarClass 
} from '../../utils/carVisualEffects';
import { useLMUWebSocket } from '../../hooks/useLMUWebSocket';

interface CarPosition {
  driverName: string;
  position: number;
  carNumber: string;
  carClass: string;
  carPosition: { x: number; y: number; z: number };
  carVelocity: { velocity: number; x: number; y: number; z: number };
  lapDistance: number; // As percentage 0-1
  sector: string;
  pitState: string;
  flag: string;
}

interface GeometryData {
  centerline?: Array<{ x: number; y: number; lapDistPct?: number; speed?: number }>;
  racingLine?: Array<{ x: number; y: number; lapDistPct?: number; speed?: number }>;
  corners?: Array<{ name: string; lapDistPct: number }>;
  trackName?: string;
  metadata?: {
    trackLength?: number;
    [key: string]: any;
  };
}

type PositionMode = 'static' | 'spline';

export const LMUTrackMapSplineWidget: React.FC = () => {
  // Use WebSocket hook for live data
  const { sessionInfo } = useLMUWebSocket();
  
  const [cars, setCars] = useState<CarPosition[]>([]);
  const [playerCar, setPlayerCar] = useState<CarPosition | null>(null);
  const [svgLoaded, setSvgLoaded] = useState(false);
  const [svgContent, setSvgContent] = useState<string>('');
  const [currentTrack, setCurrentTrack] = useState<string | null>(null);
  const [geometry, setGeometry] = useState<GeometryData | null>(null);
  const [positionMode, setPositionMode] = useState<PositionMode>('spline');
  const [showTrails, setShowTrails] = useState(true);
  // Default to static SVG to preserve original track art (no generated traces)
  const [useDynamicSVG, setUseDynamicSVG] = useState(false); // Toggle between generated and static SVG
  
  const [viewZoom, setViewZoom] = useState(1.0);
  const [viewPan, setViewPan] = useState({ x: 0, y: 0 });
  const [viewRotation, setViewRotation] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [dragMode, setDragMode] = useState<'pan' | 'rotate'>('pan');
  const [buttonsPressed, setButtonsPressed] = useState(0);
  const svgContainerRef = useRef<HTMLDivElement>(null);
  const updateCount = useRef(0);
  const carTrailsRef = useRef<Map<string, Array<{ x: number; y: number }>>>(new Map());
  
  // Track bounds from geometry or config
  const [trackBounds, setTrackBounds] = useState({
    minX: -1138.56, maxX: 670.18, minZ: -135.55, maxZ: 868.74 // Imola bounds
  });

  // Transform world coords to normalized SVG coords (matching generator)
  const worldToSVG = useCallback((x: number, z: number): { x: number; y: number } => {
    const bounds = trackBounds;
    const padding = 50;
    
    const width = bounds.maxX - bounds.minX;
    const height = bounds.maxZ - bounds.minZ;
    const aspectRatio = width / height;
    
    // Determine viewport dimensions based on aspect ratio (matching generator logic)
    const maxDimension = 1000;
    let viewportWidth, viewportHeight;
    
    if (aspectRatio > 1) {
      // Wider than tall - maximize width
      viewportWidth = maxDimension;
      viewportHeight = Math.round(maxDimension / aspectRatio);
    } else {
      // Taller than wide - maximize height
      viewportWidth = Math.round(maxDimension * aspectRatio);
      viewportHeight = maxDimension;
    }
    
    const availableWidth = viewportWidth - (padding * 2);
    const availableHeight = viewportHeight - (padding * 2);
    
    // Calculate scale to fit within available space
    const scale = Math.min(availableWidth / width, availableHeight / height);
    
    // Center the track in the viewport
    const scaledWidth = width * scale;
    const scaledHeight = height * scale;
    const offsetX = padding + (availableWidth - scaledWidth) / 2;
    const offsetY = padding + (availableHeight - scaledHeight) / 2;
    
    // Transform coordinates (matching generator exactly)
    // Generator inverts Z when collecting: z: -point.carPosition.z
    // So we must also invert the incoming Z coordinate
    let normX = ((x - bounds.minX) * scale) + offsetX;
    let normZ = ((-z - bounds.minZ) * scale) + offsetY;

    // Apply rotation if configured for this track
    const rotation = currentTrack ? (getTrackMapConfig(currentTrack)?.rotation || 0) : 0;
    if (rotation !== 0) {
      const angleRad = (rotation * Math.PI) / 180;
      const cx = viewportWidth / 2; // Center of aspect-aware viewBox
      const cy = viewportHeight / 2;
      
      const dx = normX - cx;
      const dy = normZ - cy;
      const cos = Math.cos(angleRad);
      const sin = Math.sin(angleRad);
      
      normX = cx + (dx * cos - dy * sin);
      normZ = cy + (dx * sin + dy * cos);
    }

    return { x: normX, y: normZ };
  }, [trackBounds, currentTrack]);

  // Build spline from geometry
  const spline = useMemo(() => {
    if (!geometry) return null;
    return createSplineFromGeometry(geometry, true);
  }, [geometry]);

  // Detect current track from WebSocket session info
  useEffect(() => {
    if (!sessionInfo) return;
    
    const trackName = sessionInfo.trackName || 
                     sessionInfo.TrackName || 
                     sessionInfo.track_name ||
                     'Unknown';
    
    if (trackName && trackName !== 'Unknown' && trackName !== currentTrack) {
      console.log('[LMU Track Map Spline] Track detected from WebSocket:', trackName);
      setCurrentTrack(trackName);
      
      // Load track-specific bounds from JSON file
      const loadTrackBounds = async () => {
        const boundsFilename = `track-${trackName.replace(/\s+/g, '-').toLowerCase()}-bounds.json`;
        try {
          const boundsResponse = await fetch(`/track-maps/${boundsFilename}`);
          if (boundsResponse.ok) {
            const boundsData = await boundsResponse.json();
            setTrackBounds(boundsData.bounds);
            console.log('[LMU Track Map Spline] ✅ Loaded bounds for', trackName, boundsData.bounds);
          } else {
            console.warn('[LMU Track Map Spline] No bounds file found, using config defaults');
            // Fallback to config bounds
            const config = getTrackMapConfig(trackName);
            if (config?.bounds) {
              setTrackBounds(config.bounds);
              console.log('[LMU Track Map Spline] ✅ Using config bounds for', trackName, config.bounds);
            }
          }
        } catch (err) {
          console.warn('[LMU Track Map Spline] Failed to load bounds:', err);
          // Fallback to config bounds
          const config = getTrackMapConfig(trackName);
          if (config?.bounds) {
            setTrackBounds(config.bounds);
          }
        }
      };
      
      void loadTrackBounds();
    }
  }, [sessionInfo, currentTrack]);

  // Detect current track from HTTP API (fallback if WebSocket not available)
  useEffect(() => {
    if (currentTrack && currentTrack !== 'Unknown') return; // Already have track from WebSocket
    
    const detectTrack = async () => {
      try {
        const response = await fetch('http://localhost:3012/api/lmu/session/current');
        if (response.ok) {
          const data = await response.json();
          const trackName = data.session?.track_name || data.session?.session_info?.trackName || data.trackName;
          
          if (trackName && trackName !== currentTrack && trackName !== 'Unknown') {
            console.log('[LMU Track Map Spline] Track detected from HTTP API:', trackName);
            setCurrentTrack(trackName);
            
            // Try to load track-specific bounds from JSON file
            const boundsFilename = `track-${trackName.replace(/\s+/g, '-').toLowerCase()}-bounds.json`;
            let boundsLoaded = false;
            try {
              const boundsResponse = await fetch(`/track-maps/${boundsFilename}`);
              if (boundsResponse.ok) {
                const boundsData = await boundsResponse.json();
                setTrackBounds(boundsData.bounds);
                boundsLoaded = true;
                console.log('[LMU Track Map Spline] ✅ Loaded bounds for', trackName, boundsData.bounds);
              } else {
                console.warn('[LMU Track Map Spline] No bounds file found, using config defaults');
              }
            } catch (err) {
              console.warn('[LMU Track Map Spline] Failed to load bounds:', err);
            }
            
            // Load track configuration (fallback or if bounds file not found)
            const config = getTrackMapConfig(trackName);
            if (config && config.enabled && !boundsLoaded) {
              setTrackBounds(config.bounds);
              console.log('[LMU Track Map Spline] ✅ Using config bounds for', trackName, config.bounds);
            }
          }
        }
      } catch (error) {
        console.error('[LMU Track Map Spline] Failed to detect track:', error);
      }
    };
    
    void detectTrack();
    const interval = setInterval(() => void detectTrack(), 5000);
    return () => clearInterval(interval);
  }, [currentTrack]);

  // Load saved view settings when track changes
  useEffect(() => {
    if (!currentTrack) return;
    
    const savedSettings = localStorage.getItem(`trackmap-view-${currentTrack}`);
    if (savedSettings) {
      try {
        const { zoom, pan, rotation } = JSON.parse(savedSettings);
        setViewZoom(zoom);
        setViewPan(pan);
        setViewRotation(rotation);
        console.log('[LMU Track Map Spline] ✅ Loaded saved view settings for', currentTrack);
      } catch (err) {
        console.warn('[LMU Track Map Spline] Failed to parse saved settings:', err);
      }
    } else {
      // Reset to defaults when switching tracks with no saved settings
      setViewZoom(1.0);
      setViewPan({ x: 0, y: 0 });
      setViewRotation(0);
    }
  }, [currentTrack]);

  // Auto-save view settings after user stops interacting (debounced)
  useEffect(() => {
    if (!currentTrack) return;
    
    const saveTimeout = setTimeout(() => {
      const settings = {
        zoom: viewZoom,
        pan: viewPan,
        rotation: viewRotation
      };
      localStorage.setItem(`trackmap-view-${currentTrack}`, JSON.stringify(settings));
      console.log('[LMU Track Map Spline] 💾 Auto-saved view settings');
    }, 1000); // Save 1 second after last change
    
    return () => clearTimeout(saveTimeout);
  }, [currentTrack, viewZoom, viewPan, viewRotation]);

  // Fetch geometry from server
  useEffect(() => {
    if (!currentTrack) return;

    const fetchGeometry = async () => {
      try {
        const response = await fetch(`http://localhost:3012/api/lmu/track/geometry/${currentTrack}`);
        if (response.ok) {
          const data = await response.json();
          console.log('[LMU Track Map Spline] ✅ Geometry loaded (using raw coordinates):', {
            centerlinePoints: data.centerline?.length || 0,
            racingLinePoints: data.racingLine?.length || 0,
            corners: data.corners?.length || 0
          });
          
          // Use raw geometry without transformation - SVG will be generated from same data
          setGeometry(data);
        } else {
          console.warn('[LMU Track Map Spline] Geometry not available yet');
        }
      } catch (error) {
        console.error('[LMU Track Map Spline] Failed to fetch geometry:', error);
      }
    };

    void fetchGeometry();
    const interval = setInterval(() => void fetchGeometry(), 10000); // Refresh every 10s
    return () => clearInterval(interval);
  }, [currentTrack]);

  // Fetch live standings
  useEffect(() => {
    const fetchStandings = async () => {
      try {
        const response = await fetch('http://localhost:3012/api/lmu/standings');
        if (response.ok) {
          const data: CarPosition[] = await response.json();
          setCars(data);
          
          const player = data.find(car => car.driverName === 'Dany Mitchel' || car.position === 1);
          if (player) setPlayerCar(player);
          
          updateCount.current++;
        }
      } catch (error) {
        console.error('[LMU Track Map Spline] Failed to fetch standings:', error);
      }
    };

    const interval = setInterval(fetchStandings, 100); // 10 Hz
    void fetchStandings();
    return () => clearInterval(interval);
  }, []);

  // SVG path - use dynamically generated SVG from geometry or fallback to static
  // Determine SVG path: dynamic API-generated or static file
  const svgPath = useMemo(() => {
    if (!currentTrack || currentTrack === 'Unknown') {
      return null;
    }
    
    if (useDynamicSVG) {
      // Use API-generated SVG with geometry traces
      return `http://localhost:3012/api/lmu/track/geometry/${encodeURIComponent(currentTrack)}/svg`;
    }
    
    // Use static SVG file from /track-maps/
    const config = getTrackMapConfig(currentTrack);
    if (config?.svgPath) {
      console.log('[LMU Track Map Spline] Using static SVG:', config.svgPath);
      return config.svgPath;
    }
    
    // Fallback: try direct filename construction
    const filename = `track-${currentTrack.toLowerCase().replace(/\s+/g, '-')}.svg`;
    const fallbackPath = `/track-maps/${filename}`;
    console.log('[LMU Track Map Spline] No config, trying fallback SVG:', fallbackPath);
    return fallbackPath;
  }, [currentTrack, useDynamicSVG]);

  // Load SVG
  useEffect(() => {
    const loadSVG = async () => {
      if (!svgPath) {
        setSvgLoaded(false);
        return;
      }
      
      try {
        const res = await fetch(svgPath);
        if (res.ok) {
          const text = await res.text();
          setSvgContent(text);
          setSvgLoaded(true);
          console.log('[Track Map] SVG loaded from:', svgPath);
        } else {
          console.warn('[Track Map] SVG not available:', svgPath);
          setSvgLoaded(false);
        }
      } catch (err) {
        console.error('[Track Map] Failed to load SVG:', err);
        setSvgLoaded(false);
      }
    };
    void loadSVG();
  }, [svgPath]);

  // Get car position using selected mode
  const getCarPosition = (car: CarPosition): CarSplinePosition & { svg: { x: number; y: number } } => {
    // Determine track length from generated geometry (meters). Fallback to 1 to avoid div-by-zero.
    const trackLength = (geometry?.metadata?.trackLength && geometry.metadata.trackLength > 0) ? geometry.metadata.trackLength : 1;

    // Normalize telemetry lapDistance (meters) into 0..1 lap percentage. lapDistance may be cumulative > trackLength.
    const rawLapDist = typeof car.lapDistance === 'number' ? car.lapDistance : 0;
    const lapDistPct = ((rawLapDist % trackLength) + trackLength) % trackLength / trackLength;

    if (positionMode === 'spline' && spline) {
      // Use spline interpolation for smooth positioning (expects 0..1)
      const splinePos = spline.getPositionAtLapDist(lapDistPct);
      return {
        ...splinePos,
        svg: { x: splinePos.x, y: splinePos.y },
        speed: car.carVelocity.velocity
      };
    } else {
      // Fallback to static world-to-SVG transform
      const svg = worldToSVG(car.carPosition.x, car.carPosition.z);
      return {
        x: svg.x,
        y: svg.y,
        heading: 0, // No heading in static mode
        speed: car.carVelocity.velocity,
        lapDistPct,
        svg
      };
    }
  };

  // Update car trails
  useEffect(() => {
    if (!showTrails) return;

    cars.forEach(car => {
      const carId = car.carNumber || car.driverName;
      const position = getCarPosition(car);
      
      const trail = carTrailsRef.current.get(carId) || [];
      trail.push({ x: position.svg.x, y: position.svg.y });
      
      // Limit trail length based on car class
      const config = getCarVisualConfig(car.carClass as CarClass, car === playerCar);
      if (trail.length > config.trailLength) {
        trail.shift();
      }
      
      carTrailsRef.current.set(carId, trail);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cars, positionMode, spline, showTrails]);

  // ViewBox calculation - use normalized 1000x1000 coordinate space
  const getViewBox = () => {
    // Always use 1000x1000 normalized space (matching SVG generator)
    const targetSize = 1000;
    const baseViewBox = { x: 0, y: 0, width: targetSize, height: targetSize };
    
    const scale = 1 / viewZoom;
    const centerX = baseViewBox.x + baseViewBox.width / 2;
    const centerY = baseViewBox.y + baseViewBox.height / 2;
    const newWidth = baseViewBox.width * scale;
    const newHeight = baseViewBox.height * scale;
    
    return {
      x: centerX - newWidth / 2,
      y: centerY - newHeight / 2,
      width: newWidth,
      height: newHeight
    };
  };

  const viewBox = getViewBox();

  // Mouse handlers for pan/rotate
  const handleMouseDown = (e: React.MouseEvent) => {
    setButtonsPressed(e.buttons);
    
    // LMB+RMB = rotate (buttons === 3)
    // LMB only = pan (button === 0, buttons === 1)
    if (e.buttons === 3) {
      setIsDragging(true);
      setDragStart({ x: e.clientX, y: e.clientY });
      setDragMode('rotate');
      e.preventDefault();
    } else if (e.button === 0 && e.buttons === 1) {
      setIsDragging(true);
      setDragStart({ x: e.clientX, y: e.clientY });
      setDragMode('pan');
      e.preventDefault();
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    
    const dx = e.clientX - dragStart.x;
    const dy = e.clientY - dragStart.y;
    
    if (dragMode === 'pan') {
      setViewPan(prev => ({
        x: prev.x + dx / viewZoom,
        y: prev.y + dy / viewZoom
      }));
    } else if (dragMode === 'rotate') {
      // Smooth rotation based on horizontal drag
      const rotationSpeed = 0.3;
      setViewRotation(prev => prev + dx * rotationSpeed);
    }
    
    setDragStart({ x: e.clientX, y: e.clientY });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    setButtonsPressed(0);
  };

  const handleMouseLeave = () => {
    setIsDragging(false);
    setButtonsPressed(0);
  };

  // Wheel zoom handler with scroll prevention
  const handleWheel = (e: React.WheelEvent) => {
    // Always prevent scroll when mouse is over the widget
    e.preventDefault();
    e.stopPropagation();
    
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    setViewZoom(prev => Math.max(0.5, Math.min(5.0, prev * delta)));
  };

  if (cars.length === 0) {
    return (
      <FocusableWidget title="TRACK MAP (SPLINE)" toggleKey="m">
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
      title="TRACK MAP (SPLINE)"
      info={`${currentTrack || 'Detecting...'} • ${positionMode.toUpperCase()} • ${cars.length} cars • ${viewZoom.toFixed(1)}x`}
      toggleKey="m"
    >
      {() => (
        <div 
          ref={svgContainerRef}
          className="h-full bg-surface-3 rounded overflow-hidden relative"
          onWheel={handleWheel}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseLeave}
          onContextMenu={(e) => e.preventDefault()}
          style={{ 
            cursor: isDragging 
              ? (dragMode === 'rotate' ? 'crosshair' : 'grabbing')
              : (buttonsPressed === 3 ? 'crosshair' : 'grab'),
            userSelect: 'none'
          }}
        >
          {/* Controls */}
          <div className="absolute top-2 left-2 z-20 flex gap-2">
            <button
              onClick={() => setPositionMode(prev => prev === 'static' ? 'spline' : 'static')}
              className={`px-3 py-1 rounded text-xs font-semibold transition-colors ${
                positionMode === 'spline' 
                  ? 'bg-green-500 text-white' 
                  : 'bg-gray-600 text-gray-200'
              }`}
              title="Toggle between static world coords and spline interpolation"
            >
              {positionMode === 'spline' ? '🎯 Spline Mode' : '📍 Static Mode'}
            </button>
            
            <button
              onClick={() => setShowTrails(!showTrails)}
              className={`px-3 py-1 rounded text-xs font-semibold transition-colors ${
                showTrails 
                  ? 'bg-blue-500 text-white' 
                  : 'bg-gray-600 text-gray-200'
              }`}
              title="Toggle motion trails"
            >
              {showTrails ? '✨ Trails ON' : '⭕ Trails OFF'}
            </button>
            
            <button
              onClick={() => setUseDynamicSVG(!useDynamicSVG)}
              className={`px-3 py-1 rounded text-xs font-semibold transition-colors ${
                useDynamicSVG 
                  ? 'bg-purple-500 text-white' 
                  : 'bg-gray-600 text-gray-200'
              }`}
              title="Toggle between generated SVG from geometry and static SVG file"
            >
              {useDynamicSVG ? '🎨 Generated SVG' : '🖼️ Static SVG'}
            </button>
          </div>

          {/* SVG rendering layer */}
          <svg
            viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
            className="absolute inset-0 w-full h-full"
            preserveAspectRatio="xMidYMid meet"
          >
            <g transform={`translate(${viewPan.x}, ${viewPan.y}) rotate(${viewRotation}, 500, 500)`}>
              {/* Track outline from SVG */}
              {svgLoaded && svgContent && (
                <g 
                  opacity="0.4"
                  transform={currentTrack ? `rotate(${getTrackMapConfig(currentTrack)?.rotation || 0}, 500, 500)` : undefined}
                  dangerouslySetInnerHTML={{ 
                    __html: svgContent
                      .replace(/<\?xml[^>]*\?>/g, '')
                      .replace(/<svg[^>]*>/g, '')
                      .replace(/<\/svg>/g, '')
                      .replace(/<title>.*?<\/title>/g, '')
                      .replace(/<rect.*?\/>/g, '')
                  }}
                />
              )}
              
              {/* Grid */}
              <defs>
                <pattern id="grid-spline" width="50" height="50" patternUnits="userSpaceOnUse">
                  <path d="M 50 0 L 0 0 0 50" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="0.5" />
                </pattern>
              </defs>
              <rect x={viewBox.x} y={viewBox.y} width={viewBox.width} height={viewBox.height} fill="url(#grid-spline)" />

            {/* Render spline centerline (debug) */}
            {spline && positionMode === 'spline' && (
              <g opacity="0.3">
                {spline.getRawPoints().map((point, idx) => (
                  <circle
                    key={idx}
                    cx={point.x}
                    cy={point.y}
                    r="2"
                    fill="#ffffff"
                  />
                ))}
              </g>
            )}

            {/* Car motion trails */}
            {showTrails && cars.map(car => {
              const carId = car.carNumber || car.driverName;
              const trail = carTrailsRef.current.get(carId) || [];
              
              return (
                <g key={`trail-${carId}`} dangerouslySetInnerHTML={{ 
                  __html: renderMotionTrailSVG(trail, car.carClass as CarClass, car === playerCar) 
                }} />
              );
            })}

            {/* Cars */}
            {cars.map(car => {
              const position = getCarPosition(car);
              const isPlayer = car === playerCar;
              
              return (
                <g key={car.carNumber || car.driverName}>
                  {/* Car dot with class styling */}
                  <g dangerouslySetInnerHTML={{ 
                    __html: renderCarDotSVG(
                      position.svg.x, 
                      position.svg.y, 
                      position.heading, 
                      car.carClass as CarClass, 
                      isPlayer,
                      car.carVelocity.velocity
                    ) 
                  }} />
                  
                  {/* Position number */}
                  <text
                    x={position.svg.x}
                    y={position.svg.y - 15}
                    fontSize="10"
                    fill={isPlayer ? '#fbbf24' : '#ffffff'}
                    textAnchor="middle"
                    fontWeight={isPlayer ? 'bold' : 'normal'}
                  >
                    {car.position}
                  </text>

                  {/* Player tag */}
                  {isPlayer && (
                    <text
                      x={position.svg.x}
                      y={position.svg.y + 25}
                      fontSize="9"
                      fill="#fbbf24"
                      textAnchor="middle"
                      fontWeight="bold"
                    >
                      YOU
                    </text>
                  )}
                </g>
              );
            })}
            </g>
          </svg>

          {/* Legend */}
          <div className="absolute bottom-2 left-2 right-2 grid grid-cols-4 gap-2 text-xs text-text-tertiary bg-black/50 p-2 rounded">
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
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full bg-yellow-500"></div>
              <span>YOU</span>
            </div>
          </div>
        </div>
      )}
    </FocusableWidget>
  );
};

export default LMUTrackMapSplineWidget;
