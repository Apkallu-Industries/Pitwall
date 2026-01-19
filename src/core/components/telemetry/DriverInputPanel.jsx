import { useDriverInputRates } from './useDriverInputRates';
import { useAdapterController } from '@/context/AdapterControllerContext.jsx';

/**
 * Rate bar component
 */
function RateBar({ label, value, color, unit = '%/s' }) {
  const absValue = Math.abs(value);
  const maxRate = 1000; // Max expected rate for scaling
  const percentage = Math.min((absValue / maxRate) * 100, 100);
  const isPositive = value >= 0;

  return (
    <div className="rate-bar mb-3">
      <div className="flex justify-between items-center mb-1">
        <span className="text-sm font-medium text-white/90">{label}</span>
        <span className="text-sm font-mono text-white">
          {isPositive ? '+' : ''}{value.toFixed(0)} {unit}
        </span>
      </div>
      
      <div className="relative h-6 bg-white/10 rounded overflow-hidden">
        {/* Bar */}
        <div
          className="absolute top-0 left-0 h-full transition-all duration-100"
          style={{
            width: `${percentage}%`,
            backgroundColor: color,
            opacity: 0.8,
          }}
        />
        
        {/* Threshold markers */}
        <div className="absolute top-0 left-1/4 w-px h-full bg-white/40 opacity-30"></div>
        <div className="absolute top-0 left-1/2 w-px h-full bg-white/40 opacity-50"></div>
        <div className="absolute top-0 left-3/4 w-px h-full bg-white/40 opacity-30"></div>
      </div>
    </div>
  );
}

export function DriverInputPanel({ gameId, width = 350 }) {
  const { activeAdapter } = useAdapterController();
  const activeGame = gameId || activeAdapter?.id?.toLowerCase() || 'iracing';
  const rates = useDriverInputRates(activeGame);

  // Classify smoothness
  const avgRate = (Math.abs(rates.throttleRate) + Math.abs(rates.brakeRate)) / 2;
  const smoothness = avgRate < 200 ? 'Smooth' : avgRate < 500 ? 'Moderate' : 'Aggressive';
  const smoothnessColor = avgRate < 200 ? '#10b981' : avgRate < 500 ? '#eab308' : '#ef4444';

  return (
    <div className="driver-input-panel" style={{ width: `${width}px` }}>
      <div className="mb-3">
        <h3 className="text-lg font-semibold text-white">Driver Input Rates</h3>
        <p className="text-xs text-white/70">Application/release analysis</p>
      </div>

      {/* Rate bars */}
      <div className="bg-white/10 rounded-lg p-4 border border-white/15">
        <RateBar
          label="Throttle Rate"
          value={rates.throttleRate}
          color="#10b981"
        />
        
        <RateBar
          label="Brake Rate"
          value={rates.brakeRate}
          color="#ef4444"
        />
        
        <RateBar
          label="Steering Rate"
          value={rates.steeringRate}
          color="#06b6d4"
          unit="°/s"
        />
      </div>

      {/* Analysis */}
      <div className="mt-3 bg-white/10 rounded-lg p-3 border border-white/15">
        <div className="flex justify-between items-center">
          <span className="text-sm text-white/70">Input Style:</span>
          <span
            className="text-sm font-semibold"
            style={{ color: smoothnessColor }}
          >
            {smoothness}
          </span>
        </div>
        <div className="mt-2 text-xs text-white/60">
          {smoothness === 'Smooth' && '✓ Consistent, progressive inputs'}
          {smoothness === 'Moderate' && '⚠ Moderate input aggression'}
          {smoothness === 'Aggressive' && '⚡ High input rates - check stability'}
        </div>
      </div>

      {/* Legend */}
      <div className="mt-3 text-xs text-white/60">
        <div>• Positive = Application | Negative = Release</div>
        <div>• Higher rates = faster input changes</div>
      </div>
    </div>
  );
}

export default DriverInputPanel;
