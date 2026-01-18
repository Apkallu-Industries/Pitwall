// widgets/lmu/LMUSessionInfoWidget.tsx
import React, { useState, useEffect } from 'react';
import { useLMUWebSocket } from '../../hooks/useLMUWebSocket';

export const LMUSessionInfoWidget: React.FC = () => {
  const { telemetry, isConnected, sessionInfo: wsSessionInfo } = useLMUWebSocket();
  const [sessionType, setSessionType] = useState('--');
  const [trackName, setTrackName] = useState('--');
  const [carModel, setCarModel] = useState('--');
  const [timeRemaining, setTimeRemaining] = useState(0);
  const [lapsRemaining, setLapsRemaining] = useState(0);
  const [ambientTemp, setAmbientTemp] = useState(0);
  const [trackTemp, setTrackTemp] = useState(0);
  const [raining, setRaining] = useState(0);
  const [wetness, setWetness] = useState(0);
  const [windSpeed, setWindSpeed] = useState(0);

  useEffect(() => {
    if (isConnected && telemetry?.summary) {
      // Session type - use 'session' field which contains PRACTICE1, QUALIFY, RACE1, etc.
      const sessionType = wsSessionInfo?.session || 
                         wsSessionInfo?.Session || 
                         wsSessionInfo?.sessionType ||
                         wsSessionInfo?.SessionType ||
                         'PRACTICE';
      setSessionType(sessionType.toUpperCase());
      
      // Track name
      const trackName = wsSessionInfo?.trackName || 
                       wsSessionInfo?.TrackName || 
                       telemetry.summary.Track || 
                       'Unknown Track';
      setTrackName(trackName);
      
      // Car model
      const carModel = telemetry.summary.CarModel || 
                      telemetry.summary.carModel ||
                      'Unknown Car';
      setCarModel(carModel);
      
      // Time remaining
      const currentTime = wsSessionInfo?.currentEventTime || 0;
      const endTime = wsSessionInfo?.endEventTime || wsSessionInfo?.maxTime || 0;
      const remaining = endTime > 0 ? Math.max(0, endTime - currentTime) : 0;
      setTimeRemaining(remaining);
      
      // Laps remaining
      const maxLaps = wsSessionInfo?.maximumLaps || 0;
      const currentLap = telemetry.summary.LapNumber || telemetry.summary.LapsCompleted || 0;
      const lapsLeft = maxLaps > 0 && maxLaps < 4294967295 ? Math.max(0, maxLaps - currentLap) : 0;
      setLapsRemaining(lapsLeft);
      
      // Weather data
      setAmbientTemp(wsSessionInfo?.ambientTemp || 0);
      setTrackTemp(wsSessionInfo?.trackTemp || 0);
      setRaining(wsSessionInfo?.raining || 0);
      setWetness(wsSessionInfo?.averagePathWetness || 0);
      
      // Wind speed (magnitude from vector)
      const windVel = wsSessionInfo?.windSpeed?.velocity || 0;
      setWindSpeed(windVel);
    }
  }, [isConnected, telemetry, wsSessionInfo]);

  const formatTimeRemaining = (seconds: number) => {
    if (seconds === 0) return 'N/A';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="h-full bg-surface-2 rounded-lg border border-border-color p-4 flex flex-col">
      {/* Connection status */}
      <div className="absolute top-2 right-2">
        <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'} animate-pulse`}></div>
      </div>

      {/* Header */}
      <div className="text-sm text-text-secondary font-semibold mb-4 text-center">
        SESSION INFO
      </div>

      {/* Session Type Badge */}
      <div className="bg-surface-3 rounded-lg px-4 py-3 mb-4 text-center">
        <div className="text-xl font-bold font-orbitron text-accent-primary uppercase">
          {sessionType}
        </div>
      </div>

      {/* Track and Car */}
      <div className="flex-1 flex flex-col gap-3">
        <div className="bg-surface-3 rounded p-3">
          <div className="text-xs text-text-tertiary mb-1">TRACK</div>
          <div className="text-sm font-semibold text-text-primary truncate">
            {trackName}
          </div>
        </div>

        <div className="bg-surface-3 rounded p-3">
          <div className="text-xs text-text-tertiary mb-1">CAR</div>
          <div className="text-sm font-semibold text-text-primary truncate">
            {carModel}
          </div>
        </div>

        {/* Session Duration */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-surface-3 rounded p-3">
            <div className="text-xs text-text-tertiary mb-1">TIME</div>
            <div className="text-lg font-bold font-mono text-accent-primary">
              {formatTimeRemaining(timeRemaining)}
            </div>
          </div>

          <div className="bg-surface-3 rounded p-3">
            <div className="text-xs text-text-tertiary mb-1">LAPS</div>
            <div className="text-lg font-bold font-mono text-accent-primary">
              {lapsRemaining > 0 ? lapsRemaining : 'N/A'}
            </div>
          </div>
        </div>

        {/* Weather Section */}
        <div className="bg-surface-3 rounded p-3">
          <div className="text-xs text-text-tertiary mb-2 font-semibold">WEATHER CONDITIONS</div>
          
          {/* Temperature Row */}
          <div className="grid grid-cols-2 gap-2 mb-2">
            <div className="flex items-center gap-2">
              <span className="text-xs text-text-tertiary">Air:</span>
              <span className="text-sm font-bold text-orange-400">
                {ambientTemp.toFixed(1)}°C
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-text-tertiary">Track:</span>
              <span className="text-sm font-bold text-red-400">
                {trackTemp.toFixed(1)}°C
              </span>
            </div>
          </div>

          {/* Conditions Row */}
          <div className="grid grid-cols-2 gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs text-text-tertiary">Rain:</span>
              <span className={`text-sm font-bold ${raining > 0 ? 'text-blue-400' : 'text-green-400'}`}>
                {raining > 0 ? 'YES' : 'DRY'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-text-tertiary">Wind:</span>
              <span className="text-sm font-bold text-cyan-400">
                {windSpeed.toFixed(1)} m/s
              </span>
            </div>
          </div>

          {/* Wetness Indicator */}
          {wetness > 0 && (
            <div className="mt-2 pt-2 border-t border-border-color">
              <div className="flex items-center justify-between">
                <span className="text-xs text-text-tertiary">Track Wetness:</span>
                <span className="text-sm font-bold text-blue-300">
                  {(wetness * 100).toFixed(0)}%
                </span>
              </div>
              <div className="mt-1 bg-surface-2 rounded-full h-2 overflow-hidden">
                <div 
                  className="bg-gradient-to-r from-blue-500 to-cyan-400 h-full transition-all duration-500"
                  style={{ width: `${wetness * 100}%` }}
                ></div>
              </div>
            </div>
          )}
        </div>
      </div>

      {!isConnected && (
        <div className="absolute inset-0 bg-black/50 flex items-center justify-center rounded-lg">
          <span className="text-text-secondary text-sm">Waiting for LMU...</span>
        </div>
      )}
    </div>
  );
};

export default LMUSessionInfoWidget;
