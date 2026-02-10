import React, { useState, useEffect } from 'react';
import { X, Settings, Maximize2, Minimize2, Circle } from 'lucide-react';
import { Button } from '@core/components/ui/button';
import TractionCircle from './TractionCircle';

export default function TelemetryOverlay({ config, onClose }) {
  const [telemetryData, setTelemetryData] = useState(null);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [position, setPosition] = useState({ x: 20, y: 20 });
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    // 1. Electron IPC Subscription (Preferred for Desktop)
    if (window.electronAPI?.telemetry?.subscribe) {
      console.log('[TelemetryOverlay] Subscribing via IPC');
      const unsubscribe = window.electronAPI.telemetry.subscribe((update) => {
        if (!update) return;
        
        // Data can come as raw object or wrapped in .sample property
        const s = update.sample || update;
        // Map Adapter Data to Overlay Format
        const mappedData = {
          speed: s.speed,
          rpm: s.rpm,
          gear: s.gear,
          throttle: s.throttle,
          brake: s.brake,
          clutch: s.clutch,
          
          // Engine
          engineTemp: s.engineTemp || s.waterTemp || 0,
          oilTemp: s.oilTemp || 0,
          fuel: parseFloat(s.fuel || 0),
          
          // Tires (Flattened)
          tireTempFL: s.tireTemps?.fl || 0,
          tireTempFR: s.tireTemps?.fr || 0,
          tireTempRL: s.tireTemps?.rl || 0,
          tireTempRR: s.tireTemps?.rr || 0,
          
          tirePressureFL: s.tirePressures?.fl || 0,
          tirePressureFR: s.tirePressures?.fr || 0,
          tirePressureRL: s.tirePressures?.rl || 0,
          tirePressureRR: s.tirePressures?.rr || 0,
          
          // G-Force / Suspension
          gLat: s.g?.lat || 0,
          gLong: s.g?.long || 0,
          gVert: s.g?.vert || 0,
          
          suspensionFL: 0, // To be mapped if available
          suspensionFR: 0,
          suspensionRL: 0,
          suspensionRR: 0,
          
          // Timing
          currentLapTime: s.currentLapTime || 0,
          lastLapTime: s.lastLapTime || 0,
          bestLapTime: s.bestLapTime || 0,
          delta: 0 // Calc locally or from adapter
        };

        setTelemetryData(mappedData);
      });
      
      return () => unsubscribe();
    }

    // 2. WebSocket Fallback (Legacy/Web)
    const ws = new WebSocket(`ws://${window.location.hostname}:${window.location.port}/ws/telemetry`);
    
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        setTelemetryData(data);
      } catch (error) {
        console.error('Failed to parse telemetry:', error);
      }
    };

    ws.onerror = () => {
      console.error('WebSocket connection error');
    };
    
    // ... Mock listener below ...
    
    return () => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
    };
  }, []);

  const handleMouseDown = (e) => {
    if (e.target.closest('.drag-handle')) {
      setIsDragging(true);
      setDragOffset({
        x: e.clientX - position.x,
        y: e.clientY - position.y
      });
    }
  };

  const handleMouseMove = (e) => {
    if (isDragging) {
      setPosition({
        x: e.clientX - dragOffset.x,
        y: e.clientY - dragOffset.y
      });
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDragging, dragOffset]);

  const formatValue = (value, type) => {
    if (value === null || value === undefined) return '--';
    switch (type) {
      case 'speed': return `${Math.round(value)} km/h`;
      case 'rpm': return `${Math.round(value)} RPM`;
      case 'temp': return `${Math.round(value)}°C`;
      case 'pressure': return `${value.toFixed(1)} PSI`;
      case 'percent': return `${Math.round(value)}%`;
      case 'time': return value.toFixed(3);
      case 'gear': return value === 0 ? 'N' : value === -1 ? 'R' : value;
      default: return value.toFixed(1);
    }
  };

  const getMetricColor = (value, metric) => {
    if (!value) return 'text-gray-400';
    
    switch (metric) {
      case 'engineTemp':
        return value > 100 ? 'text-red-400' : value > 90 ? 'text-orange-400' : 'text-green-400';
      case 'tireTemp':
        return value > 100 ? 'text-red-400' : value > 85 ? 'text-orange-400' : value < 70 ? 'text-cyan-400' : 'text-green-400';
      case 'tirePressure':
        return value > 32 ? 'text-red-400' : value < 28 ? 'text-cyan-400' : 'text-green-400';
      case 'fuel':
        return value < 10 ? 'text-red-400' : value < 25 ? 'text-orange-400' : 'text-green-400';
      default:
        return 'text-white';
    }
  };

  const renderMetric = (key, label, value, type, category) => {
    if (!config?.metrics?.[category]?.[key]) return null;
    
    return (
      <div key={key} className="flex justify-between items-center py-1 px-2 bg-black/40 rounded">
        <span className="text-xs text-gray-400">{label}</span>
        <span className={`text-sm font-mono font-bold ${getMetricColor(value, key)}`}>
          {formatValue(value, type)}
        </span>
      </div>
    );
  };

  if (isMinimized) {
    return (
      <div
        style={{
          position: 'fixed',
          left: position.x,
          top: position.y,
          zIndex: 3001
        }}
        onMouseDown={handleMouseDown}
        className="cursor-move"
      >
        <div className="bg-black/90 backdrop-blur border border-cyan-500/50 rounded-lg p-2 shadow-2xl">
          <div className="flex items-center gap-2 drag-handle">
            <Button
              size="icon"
              variant="ghost"
              className="h-6 w-6 text-cyan-400 hover:text-cyan-300"
              onClick={() => setIsMinimized(false)}
            >
              <Maximize2 className="w-4 h-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-6 w-6 text-red-400 hover:text-red-300"
              onClick={onClose}
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const layout = config?.layout || 'compact';
  const opacity = config?.opacity || 0.9;

  return (
    <div
      style={{
        position: 'fixed',
        left: position.x,
        top: position.y,
        zIndex: 3001,
        opacity: opacity
      }}
      onMouseDown={handleMouseDown}
      className="cursor-move select-none"
    >
      <div className="bg-black/90 backdrop-blur border border-cyan-500/50 rounded-lg shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-3 py-2 border-b border-cyan-500/30 drag-handle">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-cyan-400">TELEMETRY</span>
            <div className="flex items-center gap-1.5 px-1.5 py-0.5 bg-green-500/10 border border-green-500/30 rounded-full animate-pulse">
              <div className="w-1.5 h-1.5 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]" />
              <span className="text-[8px] font-bold text-green-500 tracking-tighter uppercase">Active</span>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Button
              size="icon"
              variant="ghost"
              className="h-6 w-6 text-cyan-400 hover:text-cyan-300"
              onClick={() => setIsMinimized(true)}
            >
              <Minimize2 className="w-3 h-3" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-6 w-6 text-red-400 hover:text-red-300"
              onClick={onClose}
            >
              <X className="w-3 h-3" />
            </Button>
          </div>
        </div>

        {/* Content */}
        <div className={`p-3 space-y-2 ${layout === 'compact' ? 'max-w-xs' : 'max-w-md'}`}>
          {!telemetryData && (
            <div className="text-center py-4 text-gray-500 text-xs">
              Waiting for telemetry data...
            </div>
          )}

          {telemetryData && (
            <>
              {/* Engine Metrics */}
              {config?.metrics?.engine && (
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-cyan-400 mb-1">ENGINE</div>
                  {renderMetric('speed', 'Speed', telemetryData.speed, 'speed', 'engine')}
                  {renderMetric('rpm', 'RPM', telemetryData.rpm, 'rpm', 'engine')}
                  {renderMetric('gear', 'Gear', telemetryData.gear, 'gear', 'engine')}
                  {renderMetric('engineTemp', 'Temp', telemetryData.engineTemp, 'temp', 'engine')}
                  {renderMetric('throttle', 'Throttle', telemetryData.throttle, 'percent', 'engine')}
                  {renderMetric('brake', 'Brake', telemetryData.brake, 'percent', 'engine')}
                </div>
              )}

              {/* Traction Circle */}
              {config?.showTractionCircle && (
                <div className="flex justify-center py-2">
                  <TractionCircle telemetry={telemetryData} size={layout === 'compact' ? 140 : 180} />
                </div>
              )}

              {/* Tire Metrics */}
              {config?.metrics?.tires && (
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-cyan-400 mb-1">TIRES</div>
                  <div className="grid grid-cols-2 gap-1">
                    {/* Front Tires */}
                    {config.metrics.tires.tempFL && telemetryData.tireTempFL && (
                      <div className="bg-black/40 rounded p-1">
                        <div className="text-xs text-gray-400">FL</div>
                        <div className={`text-sm font-mono font-bold ${getMetricColor(telemetryData.tireTempFL, 'tireTemp')}`}>
                          {formatValue(telemetryData.tireTempFL, 'temp')}
                        </div>
                      </div>
                    )}
                    {config.metrics.tires.tempFR && telemetryData.tireTempFR && (
                      <div className="bg-black/40 rounded p-1">
                        <div className="text-xs text-gray-400">FR</div>
                        <div className={`text-sm font-mono font-bold ${getMetricColor(telemetryData.tireTempFR, 'tireTemp')}`}>
                          {formatValue(telemetryData.tireTempFR, 'temp')}
                        </div>
                      </div>
                    )}
                    {/* Rear Tires */}
                    {config.metrics.tires.tempRL && telemetryData.tireTempRL && (
                      <div className="bg-black/40 rounded p-1">
                        <div className="text-xs text-gray-400">RL</div>
                        <div className={`text-sm font-mono font-bold ${getMetricColor(telemetryData.tireTempRL, 'tireTemp')}`}>
                          {formatValue(telemetryData.tireTempRL, 'temp')}
                        </div>
                      </div>
                    )}
                    {config.metrics.tires.tempRR && telemetryData.tireTempRR && (
                      <div className="bg-black/40 rounded p-1">
                        <div className="text-xs text-gray-400">RR</div>
                        <div className={`text-sm font-mono font-bold ${getMetricColor(telemetryData.tireTempRR, 'tireTemp')}`}>
                          {formatValue(telemetryData.tireTempRR, 'temp')}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Suspension Metrics */}
              {config?.metrics?.suspension && (
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-cyan-400 mb-1">SUSPENSION</div>
                  {renderMetric('suspensionFL', 'FL Travel', telemetryData.suspensionFL, 'default', 'suspension')}
                  {renderMetric('suspensionFR', 'FR Travel', telemetryData.suspensionFR, 'default', 'suspension')}
                  {renderMetric('suspensionRL', 'RL Travel', telemetryData.suspensionRL, 'default', 'suspension')}
                  {renderMetric('suspensionRR', 'RR Travel', telemetryData.suspensionRR, 'default', 'suspension')}
                </div>
              )}

              {/* Lap Time Metrics */}
              {config?.metrics?.timing && (
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-cyan-400 mb-1">TIMING</div>
                  {renderMetric('currentLapTime', 'Current', telemetryData.currentLapTime, 'time', 'timing')}
                  {renderMetric('lastLapTime', 'Last Lap', telemetryData.lastLapTime, 'time', 'timing')}
                  {renderMetric('bestLapTime', 'Best', telemetryData.bestLapTime, 'time', 'timing')}
                  {renderMetric('delta', 'Delta', telemetryData.delta, 'time', 'timing')}
                </div>
              )}

              {/* Fuel & Damage */}
              {config?.metrics?.other && (
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-cyan-400 mb-1">OTHER</div>
                  {renderMetric('fuel', 'Fuel', telemetryData.fuel, 'percent', 'other')}
                  {renderMetric('damage', 'Damage', telemetryData.damage, 'percent', 'other')}
                  {renderMetric('position', 'Position', telemetryData.position, 'default', 'other')}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}