/**
 * Class-Based Visual Effects for Track Map Cars
 * 
 * Renders different visual styles per car class:
 * - Hypercar: Aggressive red trail with angular styling
 * - LMP2: Blue trail with streamlined design
 * - LMGT3: Green trail with balanced aesthetics
 * - Player: Enhanced golden trail with delta markers and glow
 * 
 * Supports both SVG and Canvas rendering contexts
 */

export type CarClass = 'Hypercar' | 'LMP2' | 'LMGT3' | 'GTE' | 'Unknown';

export interface CarVisualConfig {
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
  trailLength: number; // Number of historical positions to render
  trailOpacity: number; // Base opacity for trail
  dotSize: number; // Base dot radius
  showHeading: boolean; // Render directional arrow
  showSpeed: boolean; // Render speed indicator
  strokeWidth: number;
}

/**
 * Get visual configuration for a car class
 */
export function getCarVisualConfig(
  carClass: CarClass,
  isPlayer: boolean = false
): CarVisualConfig {
  // Player always gets enhanced visuals
  if (isPlayer) {
    return {
      primaryColor: '#fbbf24', // Gold
      secondaryColor: '#f59e0b', // Amber
      glowColor: '#fef3c7', // Light yellow
      trailLength: 30,
      trailOpacity: 0.8,
      dotSize: 10,
      showHeading: true,
      showSpeed: true,
      strokeWidth: 3
    };
  }

  // Class-specific configs
  const configs: Record<CarClass, CarVisualConfig> = {
    'Hypercar': {
      primaryColor: '#ef4444', // Red
      secondaryColor: '#dc2626',
      glowColor: '#fecaca',
      trailLength: 20,
      trailOpacity: 0.6,
      dotSize: 8,
      showHeading: true,
      showSpeed: false,
      strokeWidth: 2
    },
    'LMP2': {
      primaryColor: '#3b82f6', // Blue
      secondaryColor: '#2563eb',
      glowColor: '#bfdbfe',
      trailLength: 15,
      trailOpacity: 0.5,
      dotSize: 7,
      showHeading: true,
      showSpeed: false,
      strokeWidth: 1.5
    },
    'LMGT3': {
      primaryColor: '#22c55e', // Green
      secondaryColor: '#16a34a',
      glowColor: '#bbf7d0',
      trailLength: 12,
      trailOpacity: 0.4,
      dotSize: 6,
      showHeading: false,
      showSpeed: false,
      strokeWidth: 1.5
    },
    'GTE': {
      primaryColor: '#f59e0b', // Orange
      secondaryColor: '#d97706',
      glowColor: '#fed7aa',
      trailLength: 12,
      trailOpacity: 0.4,
      dotSize: 6,
      showHeading: false,
      showSpeed: false,
      strokeWidth: 1.5
    },
    'Unknown': {
      primaryColor: '#94a3b8', // Slate
      secondaryColor: '#64748b',
      glowColor: '#e2e8f0',
      trailLength: 10,
      trailOpacity: 0.3,
      dotSize: 5,
      showHeading: false,
      showSpeed: false,
      strokeWidth: 1
    }
  };

  return configs[carClass] || configs['Unknown'];
}

/**
 * Render car dot with class-specific styling (SVG)
 */
export function renderCarDotSVG(
  x: number,
  y: number,
  heading: number,
  carClass: CarClass,
  isPlayer: boolean,
  velocity?: number
): string {
  const config = getCarVisualConfig(carClass, isPlayer);
  
  const elements: string[] = [];

  // Glow effect (outer circle)
  elements.push(`
    <circle
      cx="${x}"
      cy="${y}"
      r="${config.dotSize + 3}"
      fill="${config.glowColor}"
      opacity="${config.trailOpacity * 0.3}"
    />
  `);

  // Main dot
  elements.push(`
    <circle
      cx="${x}"
      cy="${y}"
      r="${config.dotSize}"
      fill="${config.primaryColor}"
      stroke="${config.secondaryColor}"
      stroke-width="${config.strokeWidth}"
    />
  `);

  // Heading arrow (if enabled)
  if (config.showHeading) {
    const arrowLength = config.dotSize * 2;
    const arrowX = x + Math.cos(heading) * arrowLength;
    const arrowY = y + Math.sin(heading) * arrowLength;
    
    elements.push(`
      <line
        x1="${x}"
        y1="${y}"
        x2="${arrowX}"
        y2="${arrowY}"
        stroke="${config.primaryColor}"
        stroke-width="${config.strokeWidth * 0.8}"
        opacity="0.8"
      />
    `);
  }

  // Speed indicator (if enabled and velocity available)
  if (config.showSpeed && velocity !== undefined) {
    const speedKmh = Math.round(velocity * 3.6);
    elements.push(`
      <text
        x="${x + config.dotSize + 5}"
        y="${y + 4}"
        font-size="10"
        fill="${config.primaryColor}"
        font-weight="bold"
      >
        ${speedKmh}
      </text>
    `);
  }

  return elements.join('\n');
}

/**
 * Render motion trail (SVG polyline)
 */
export function renderMotionTrailSVG(
  positions: Array<{ x: number; y: number }>,
  carClass: CarClass,
  isPlayer: boolean
): string {
  if (positions.length < 2) return '';

  const config = getCarVisualConfig(carClass, isPlayer);
  const points = positions.map(p => `${p.x},${p.y}`).join(' ');

  return `
    <polyline
      points="${points}"
      fill="none"
      stroke="${config.primaryColor}"
      stroke-width="${config.strokeWidth}"
      opacity="${config.trailOpacity}"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  `;
}

/**
 * Render car dot with class-specific styling (Canvas)
 */
export function renderCarDotCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  heading: number,
  carClass: CarClass,
  isPlayer: boolean,
  velocity?: number
): void {
  const config = getCarVisualConfig(carClass, isPlayer);

  ctx.save();

  // Glow effect
  ctx.beginPath();
  ctx.arc(x, y, config.dotSize + 3, 0, Math.PI * 2);
  ctx.fillStyle = config.glowColor;
  ctx.globalAlpha = config.trailOpacity * 0.3;
  ctx.fill();

  // Main dot
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(x, y, config.dotSize, 0, Math.PI * 2);
  ctx.fillStyle = config.primaryColor;
  ctx.fill();
  ctx.strokeStyle = config.secondaryColor;
  ctx.lineWidth = config.strokeWidth;
  ctx.stroke();

  // Heading arrow
  if (config.showHeading) {
    const arrowLength = config.dotSize * 2;
    const arrowX = x + Math.cos(heading) * arrowLength;
    const arrowY = y + Math.sin(heading) * arrowLength;

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(arrowX, arrowY);
    ctx.strokeStyle = config.primaryColor;
    ctx.lineWidth = config.strokeWidth * 0.8;
    ctx.globalAlpha = 0.8;
    ctx.stroke();
  }

  // Speed indicator
  if (config.showSpeed && velocity !== undefined) {
    const speedKmh = Math.round(velocity * 3.6);
    ctx.globalAlpha = 1;
    ctx.fillStyle = config.primaryColor;
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText(`${speedKmh}`, x + config.dotSize + 5, y + 4);
  }

  ctx.restore();
}

/**
 * Render motion trail (Canvas)
 */
export function renderMotionTrailCanvas(
  ctx: CanvasRenderingContext2D,
  positions: Array<{ x: number; y: number }>,
  carClass: CarClass,
  isPlayer: boolean
): void {
  if (positions.length < 2) return;

  const config = getCarVisualConfig(carClass, isPlayer);

  ctx.save();
  ctx.strokeStyle = config.primaryColor;
  ctx.lineWidth = config.strokeWidth;
  ctx.globalAlpha = config.trailOpacity;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(positions[0].x, positions[0].y);
  for (let i = 1; i < positions.length; i++) {
    ctx.lineTo(positions[i].x, positions[i].y);
  }
  ctx.stroke();

  ctx.restore();
}

/**
 * Calculate speed-based color (for alternative rendering modes)
 */
export function getSpeedColor(velocityMs: number): string {
  const speedKmh = velocityMs * 3.6;
  
  if (speedKmh < 100) return '#22c55e'; // Green (slow)
  if (speedKmh < 150) return '#eab308'; // Yellow (medium)
  if (speedKmh < 200) return '#f59e0b'; // Orange (fast)
  if (speedKmh < 250) return '#ef4444'; // Red (very fast)
  return '#dc2626'; // Dark red (extreme)
}

/**
 * Get position color (for pit lane, off-track, etc.)
 */
export function getPositionStateColor(
  pitState: string,
  flag: string
): string | null {
  // Pit lane override
  if (pitState && pitState !== 'None') {
    return '#6366f1'; // Indigo for pitting
  }

  // Flag override
  if (flag === 'YELLOW') return '#eab308';
  if (flag === 'RED') return '#dc2626';
  if (flag === 'BLUE') return '#3b82f6';

  return null; // Use default class color
}
