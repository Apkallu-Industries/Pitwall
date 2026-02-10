import React, { useEffect, useState } from 'react';
import TelemetryOverlay from '@core/components/telemetry/TelemetryOverlay';

export default function TelemetryOverlayWindow() {
  const [config, setConfig] = useState(null);
  const [targetLap, setTargetLap] = useState(null);
  const [showTarget, setShowTarget] = useState(false);

  useEffect(() => {
    const fetchConfig = async () => {
      // Get popoutId from URL query params
      const params = new URLSearchParams(window.location.hash.split('?')[1]);
      const popoutId = params.get('popoutId');

      // Priority 1: Fetch from Main process via IPC
      if (popoutId && window.electronAPI?.popoutWindow?.getData) {
        const result = await window.electronAPI.popoutWindow.getData(popoutId);
        if (result.success && result.data) {
          setConfig(result.data);
          document.body.style.background = 'transparent';
          return;
        }
      }

      // Priority 2: Fallback to window.opener (for web browser context)
      const openerConfig = window.opener?.telemetryConfig;
      if (openerConfig) {
        setConfig(openerConfig);
        document.body.style.background = 'transparent';
        return;
      }

      // Priority 3: Fallback to localStorage
      const saved = localStorage.getItem('telemetry_overlay_config');
      setConfig(saved ? JSON.parse(saved) : {
        layout: 'compact',
        opacity: 0.9,
        metrics: {
          engine: { speed: true, rpm: true, gear: true, engineTemp: true, throttle: true, brake: true },
          tires: { tempFL: true, tempFR: true, tempRL: true, tempRR: true },
          suspension: {},
          timing: { currentLapTime: true, lastLapTime: true, bestLapTime: true },
          other: { fuel: true }
        }
      });
      document.body.style.background = 'transparent';
    };

    fetchConfig();
  }, []);

  // Check for target lap updates from prediction engine
  useEffect(() => {
    const checkForTarget = () => {
      const targetData = localStorage.getItem('ddre_overlay_target');
      if (targetData) {
        try {
          const parsed = JSON.parse(targetData);
          const targetAge = Date.now() - new Date(parsed.timestamp).getTime();
          
          // Only show if target was set within last 5 minutes
          if (targetAge < 5 * 60 * 1000) {
            setTargetLap(parsed);
            setShowTarget(true);
            
            // Auto-fade after 8 seconds
            setTimeout(() => setShowTarget(false), 8000);
          }
        } catch (e) {
          console.error('Failed to parse target lap:', e);
        }
      }
    };

    checkForTarget();
    
    // Poll for updates every 2 seconds
    const interval = setInterval(checkForTarget, 2000);
    return () => clearInterval(interval);
  }, []);

  if (!config) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-transparent">
        <p className="text-white/60 font-mono text-xs">Initializing Transparency...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-transparent">
      {/* Target Lap Display with Auto-Fade */}
      {targetLap && (
        <div 
          className={`fixed top-2 left-1/2 transform -translate-x-1/2 z-50 transition-opacity duration-500 ${showTarget ? 'opacity-100' : 'opacity-0'}`}
        >
          <div className="bg-purple-600/90 backdrop-blur-sm rounded-lg px-4 py-2 border border-purple-400/50 shadow-lg shadow-purple-500/30">
            <div className="flex items-center gap-3">
              <span className="text-purple-200 text-xs font-medium">TARGET LAP</span>
              <span className="text-white font-bold text-lg font-mono">{targetLap.lapTime}</span>
            </div>
          </div>
        </div>
      )}
      
      <TelemetryOverlay 
        config={config} 
        onClose={() => window.close()}
        targetLap={targetLap?.lapTime}
      />
    </div>
  );
}