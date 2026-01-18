/**
 * @file LMUWeatherWidget.tsx
 * @description LMU-native weather widget
 * Shows comprehensive weather and track conditions from sessionInfo endpoint
 * 
 * @author Apkallu Industries
 * @created 2025-11-04
 * @updated 2025-11-14 - Enhanced with sessionInfo data
 */

import React, { useState, useEffect } from 'react';
import { useLMUWebSocket } from '../../hooks/useLMUWebSocket';

export const LMUWeatherWidget: React.FC = () => {
  const { isConnected, sessionInfo: wsSessionInfo } = useLMUWebSocket();
  const [ambientTemp, setAmbientTemp] = useState(0);
  const [trackTemp, setTrackTemp] = useState(0);
  const [raining, setRaining] = useState(0);
  const [darkCloud, setDarkCloud] = useState(0);
  const [avgWetness, setAvgWetness] = useState(0);
  const [minWetness, setMinWetness] = useState(0);
  const [maxWetness, setMaxWetness] = useState(0);
  const [windSpeed, setWindSpeed] = useState(0);
  const [windX, setWindX] = useState(0);
  const [windZ, setWindZ] = useState(0);
  const [yellowFlag, setYellowFlag] = useState('NONE');

  useEffect(() => {
    if (isConnected && wsSessionInfo) {
      setAmbientTemp(wsSessionInfo.ambientTemp || 0);
      setTrackTemp(wsSessionInfo.trackTemp || 0);
      setRaining(wsSessionInfo.raining || 0);
      setDarkCloud(wsSessionInfo.darkCloud || 0);
      setAvgWetness(wsSessionInfo.averagePathWetness || 0);
      setMinWetness(wsSessionInfo.minPathWetness || 0);
      setMaxWetness(wsSessionInfo.maxPathWetness || 0);
      
      const wind = wsSessionInfo.windSpeed || {};
      setWindSpeed(wind.velocity || 0);
      setWindX(wind.x || 0);
      setWindZ(wind.z || 0);
      
      setYellowFlag(wsSessionInfo.yellowFlagState || 'NONE');
    }
  }, [isConnected, wsSessionInfo]);

  // Calculate wind direction (0° = North, 90° = East, etc.)
  const windDirection = () => {
    if (windSpeed === 0) return 0;
    let angle = Math.atan2(windX, windZ) * (180 / Math.PI);
    if (angle < 0) angle += 360;
    return angle;
  };

  const windCompass = () => {
    const dir = windDirection();
    if (dir >= 337.5 || dir < 22.5) return 'N';
    if (dir >= 22.5 && dir < 67.5) return 'NE';
    if (dir >= 67.5 && dir < 112.5) return 'E';
    if (dir >= 112.5 && dir < 157.5) return 'SE';
    if (dir >= 157.5 && dir < 202.5) return 'S';
    if (dir >= 202.5 && dir < 247.5) return 'SW';
    if (dir >= 247.5 && dir < 292.5) return 'W';
    return 'NW';
  };

  const getTempColor = (temp: number) => {
    if (temp < 15) return 'text-blue-400';
    if (temp < 25) return 'text-green-400';
    if (temp < 35) return 'text-yellow-400';
    if (temp < 45) return 'text-orange-400';
    return 'text-red-400';
  };

  return (
    <div className="h-full bg-surface-2 rounded-lg border border-border-color p-4 flex flex-col">
      {/* Connection status */}
      <div className="absolute top-2 right-2">
        <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'} animate-pulse`}></div>
      </div>

      {/* Header */}
      <div className="text-sm text-text-secondary font-semibold mb-4 text-center">
        WEATHER & CONDITIONS
      </div>

      {/* Temperature Section */}
      <div className="bg-surface-3 rounded-lg p-3 mb-3">
        <div className="text-xs text-text-tertiary mb-2 font-semibold">TEMPERATURE</div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="text-xs text-text-tertiary mb-1">Ambient</div>
            <div className={`text-2xl font-bold font-mono ${getTempColor(ambientTemp)}`}>
              {ambientTemp.toFixed(1)}°
            </div>
          </div>
          <div>
            <div className="text-xs text-text-tertiary mb-1">Track</div>
            <div className={`text-2xl font-bold font-mono ${getTempColor(trackTemp)}`}>
              {trackTemp.toFixed(1)}°
            </div>
          </div>
        </div>
        <div className="mt-2 text-xs text-text-tertiary">
          Delta: <span className="text-accent-primary font-semibold">
            {(trackTemp - ambientTemp).toFixed(1)}°C
          </span>
        </div>
      </div>

      {/* Precipitation & Cloud */}
      <div className="bg-surface-3 rounded-lg p-3 mb-3">
        <div className="text-xs text-text-tertiary mb-2 font-semibold">PRECIPITATION</div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm">Rain Status:</span>
          <div className="flex items-center gap-2">
            {raining > 0 ? (
              <>
                <svg className="w-5 h-5 text-blue-400" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M5.5 16.5c0 .828-.448 1.5-1 1.5s-1-.672-1-1.5S3.948 15 4.5 15s1 .672 1 1.5zm5 0c0 .828-.448 1.5-1 1.5s-1-.672-1-1.5.448-1.5 1-1.5 1 .672 1 1.5zm5 0c0 .828-.448 1.5-1 1.5s-1-.672-1-1.5.448-1.5 1-1.5 1 .672 1 1.5zM7 11.5a.5.5 0 01.5.5v2a.5.5 0 01-1 0v-2a.5.5 0 01.5-.5zm5 0a.5.5 0 01.5.5v2a.5.5 0 01-1 0v-2a.5.5 0 01.5-.5zm-1-4C9.343 7.5 8 9.015 8 11c0 1.657 1.343 3 3 3s3-1.343 3-3c0-1.985-1.343-3.5-3-3.5z" clipRule="evenodd" />
                </svg>
                <span className="text-blue-400 font-bold">RAINING</span>
              </>
            ) : (
              <>
                <svg className="w-5 h-5 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M10 2a6 6 0 00-6 6c0 4.314 6 10 6 10s6-5.686 6-10a6 6 0 00-6-6zm0 8a2 2 0 110-4 2 2 0 010 4z" />
                </svg>
                <span className="text-green-400 font-bold">DRY</span>
              </>
            )}
          </div>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm">Cloud Cover:</span>
          <span className={`font-semibold ${darkCloud > 0.5 ? 'text-gray-400' : 'text-yellow-400'}`}>
            {darkCloud > 0.7 ? 'Heavy' : darkCloud > 0.3 ? 'Partial' : 'Clear'}
          </span>
        </div>
      </div>

      {/* Track Wetness */}
      <div className="bg-surface-3 rounded-lg p-3 mb-3">
        <div className="text-xs text-text-tertiary mb-2 font-semibold">TRACK WETNESS</div>
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-text-tertiary">Average:</span>
            <span className="text-blue-300 font-bold">{(avgWetness * 100).toFixed(1)}%</span>
          </div>
          <div className="bg-surface-2 rounded-full h-3 overflow-hidden">
            <div 
              className="bg-gradient-to-r from-blue-500 to-cyan-400 h-full transition-all duration-500"
              style={{ width: `${avgWetness * 100}%` }}
            ></div>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="flex justify-between">
              <span className="text-text-tertiary">Min:</span>
              <span className="text-blue-200">{(minWetness * 100).toFixed(1)}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-tertiary">Max:</span>
              <span className="text-blue-400">{(maxWetness * 100).toFixed(1)}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* Wind */}
      <div className="bg-surface-3 rounded-lg p-3 mb-3">
        <div className="text-xs text-text-tertiary mb-2 font-semibold">WIND</div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="relative w-12 h-12">
              {/* Wind compass */}
              <svg className="w-full h-full" viewBox="0 0 40 40">
                <circle cx="20" cy="20" r="18" fill="none" stroke="currentColor" strokeWidth="1" className="text-border-color" />
                {/* Cardinal directions */}
                <text x="20" y="6" fontSize="6" textAnchor="middle" className="fill-text-tertiary">N</text>
                <text x="34" y="22" fontSize="6" textAnchor="middle" className="fill-text-tertiary">E</text>
                <text x="20" y="36" fontSize="6" textAnchor="middle" className="fill-text-tertiary">S</text>
                <text x="6" y="22" fontSize="6" textAnchor="middle" className="fill-text-tertiary">W</text>
                {/* Wind arrow */}
                <g transform={`rotate(${windDirection()} 20 20)`}>
                  <polygon points="20,8 18,16 20,15 22,16" fill="currentColor" className="text-cyan-400" />
                  <line x1="20" y1="16" x2="20" y2="28" stroke="currentColor" strokeWidth="2" className="text-cyan-400" />
                </g>
              </svg>
            </div>
            <div>
              <div className="text-xl font-bold text-cyan-400 font-mono">
                {windSpeed.toFixed(1)}
              </div>
              <div className="text-xs text-text-tertiary">m/s</div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-lg font-bold text-cyan-300">{windCompass()}</div>
            <div className="text-xs text-text-tertiary">{windDirection().toFixed(0)}°</div>
          </div>
        </div>
      </div>

      {/* Flags */}
      {yellowFlag !== 'NONE' && (
        <div className="bg-yellow-500/20 border border-yellow-500 rounded-lg p-3">
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5 text-yellow-400 animate-pulse" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M3 3a1 1 0 011 1v12a1 1 0 11-2 0V4a1 1 0 011-1zm7.707 3.293a1 1 0 010 1.414L9.414 9H17a1 1 0 110 2H9.414l1.293 1.293a1 1 0 01-1.414 1.414l-3-3a1 1 0 010-1.414l3-3a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
            <div>
              <div className="text-xs text-text-tertiary">Yellow Flag</div>
              <div className="text-sm font-bold text-yellow-400">{yellowFlag}</div>
            </div>
          </div>
        </div>
      )}

      {!isConnected && (
        <div className="absolute inset-0 bg-black/50 flex items-center justify-center rounded-lg">
          <span className="text-text-secondary text-sm">Waiting for LMU...</span>
        </div>
      )}
    </div>
  );
};

export default LMUWeatherWidget;
