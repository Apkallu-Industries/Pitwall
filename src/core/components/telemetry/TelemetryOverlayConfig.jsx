import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@core/components/ui/card';
import { Button } from '@core/components/ui/button';
import { Label } from '@core/components/ui/label';
import { Switch } from '@core/components/ui/switch';
import { Slider } from '@core/components/ui/slider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@core/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@core/components/ui/tabs';
import { Monitor, Layers, Settings } from 'lucide-react';
import { toast } from 'sonner';

const DEFAULT_CONFIG = {
  layout: 'compact',
  opacity: 0.9,
  showTractionCircle: true,
  metrics: {
    engine: {
      speed: true,
      rpm: true,
      gear: true,
      engineTemp: true,
      throttle: true,
      brake: true
    },
    tires: {
      tempFL: true,
      tempFR: true,
      tempRL: true,
      tempRR: true,
      pressureFL: false,
      pressureFR: false,
      pressureRL: false,
      pressureRR: false
    },
    suspension: {
      suspensionFL: false,
      suspensionFR: false,
      suspensionRL: false,
      suspensionRR: false
    },
    timing: {
      currentLapTime: true,
      lastLapTime: true,
      bestLapTime: true,
      delta: true
    },
    other: {
      fuel: true,
      damage: false,
      position: true
    }
  }
};

const PRESETS = {
  minimal: {
    ...DEFAULT_CONFIG,
    showTractionCircle: false,
    metrics: {
      engine: { speed: true, rpm: true, gear: true, engineTemp: false, throttle: false, brake: false },
      tires: { tempFL: false, tempFR: false, tempRL: false, tempRR: false },
      suspension: { suspensionFL: false, suspensionFR: false, suspensionRL: false, suspensionRR: false },
      timing: { currentLapTime: true, lastLapTime: false, bestLapTime: true, delta: false },
      other: { fuel: false, damage: false, position: false }
    }
  },
  full: {
    ...DEFAULT_CONFIG,
    layout: 'expanded',
    showTractionCircle: true,
    metrics: {
      engine: { speed: true, rpm: true, gear: true, engineTemp: true, throttle: true, brake: true },
      tires: { tempFL: true, tempFR: true, tempRL: true, tempRR: true, pressureFL: true, pressureFR: true, pressureRL: true, pressureRR: true },
      suspension: { suspensionFL: true, suspensionFR: true, suspensionRL: true, suspensionRR: true },
      timing: { currentLapTime: true, lastLapTime: true, bestLapTime: true, delta: true },
      other: { fuel: true, damage: true, position: true }
    }
  }
};

export default function TelemetryOverlayConfig({ onLaunch }) {
  const [config, setConfig] = useState(() => {
    const saved = localStorage.getItem('telemetry_overlay_config');
    return saved ? JSON.parse(saved) : DEFAULT_CONFIG;
  });

  const updateConfig = (updates) => {
    const newConfig = { ...config, ...updates };
    setConfig(newConfig);
    localStorage.setItem('telemetry_overlay_config', JSON.stringify(newConfig));
  };

  const toggleMetric = (category, metric) => {
    const newMetrics = {
      ...config.metrics,
      [category]: {
        ...config.metrics[category],
        [metric]: !config.metrics[category][metric]
      }
    };
    updateConfig({ metrics: newMetrics });
  };

  const loadPreset = (presetName) => {
    const preset = PRESETS[presetName];
    setConfig(preset);
    localStorage.setItem('telemetry_overlay_config', JSON.stringify(preset));
    toast.success(`${presetName.charAt(0).toUpperCase() + presetName.slice(1)} preset loaded`);
  };

  const handleLaunch = async () => {
    // Use IPC to open a persistent pop-out managed by the Main process
    if (window.electronAPI?.popoutWindow?.open) {
      const result = await window.electronAPI.popoutWindow.open('telemetry-overlay', config);
      if (result.success) {
        toast.success('Overlay launched! Position it over your game window.');
      } else {
        toast.error('Failed to launch overlay.');
      }
    } else {
      // Fallback for web browser (non-Electron)
      const overlayWindow = window.open(
        '/telemetry-overlay-window',
        'TelemetryOverlay',
        'width=400,height=600,left=50,top=50,toolbar=no,menubar=no,status=no'
      );

      if (overlayWindow) {
        overlayWindow.telemetryConfig = config;
        toast.success('Overlay launched! Position it over your game window.');
      } else {
        toast.error('Popup blocked. Please allow popups for this site.');
      }
    }
  };

  return (
    <Card className="bg-white/5/50 border-white/10 backdrop-blur">
      <CardHeader className="pb-4">
        <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
          <Monitor className="w-5 h-5 text-cyan-500" />
          Telemetry Overlay Configuration
        </CardTitle>
        <p className="text-white/80 text-sm mt-1">
          Configure which metrics to display in the real-time overlay. Works best with windowed borderless mode.
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Presets */}
        <div className="space-y-2">
          <Label className="text-white/80 text-sm">Quick Presets</Label>
          <div className="grid grid-cols-3 gap-2">
            <Button
              variant="outline"
              onClick={() => loadPreset('minimal')}
              className="bg-white/10 border-white/15 hover:border-cyan-500"
            >
              Minimal
            </Button>
            <Button
              variant="outline"
              onClick={() => updateConfig(DEFAULT_CONFIG)}
              className="bg-white/10 border-white/15 hover:border-cyan-500"
            >
              Balanced
            </Button>
            <Button
              variant="outline"
              onClick={() => loadPreset('full')}
              className="bg-white/10 border-white/15 hover:border-cyan-500"
            >
              Full
            </Button>
          </div>
        </div>

        {/* Layout & Appearance */}
        <div className="space-y-4">
          <div className="space-y-2">
            <Label className="text-white/80 text-sm">Layout Style</Label>
            <Select value={config.layout} onValueChange={(v) => updateConfig({ layout: v })}>
              <SelectTrigger className="bg-white/10 border-white/15 text-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-white/10 border-white/15">
                <SelectItem value="compact">Compact</SelectItem>
                <SelectItem value="expanded">Expanded</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-white/80 text-sm">Opacity</Label>
              <span className="text-cyan-400 text-sm font-mono">{Math.round(config.opacity * 100)}%</span>
            </div>
            <Slider
              value={[config.opacity * 100]}
              onValueChange={([v]) => updateConfig({ opacity: v / 100 })}
              min={50}
              max={100}
              step={5}
              className="[&_[role=slider]]:bg-cyan-500"
            />
          </div>

        </div>

        {/* Metrics Selection */}
        <Tabs defaultValue="engine" className="w-full">
          <TabsList className="bg-white/10 w-full grid grid-cols-5 gap-1">
            <TabsTrigger value="engine" className="text-xs">Engine</TabsTrigger>
            <TabsTrigger value="tires" className="text-xs">Tires</TabsTrigger>
            <TabsTrigger value="suspension" className="text-xs">Suspension</TabsTrigger>
            <TabsTrigger value="timing" className="text-xs">Timing</TabsTrigger>
            <TabsTrigger value="other" className="text-xs">Other</TabsTrigger>
          </TabsList>

          <TabsContent value="engine" className="space-y-2 mt-4">
            {Object.keys(config.metrics.engine).map((metric) => (
              <div key={metric} className="flex items-center justify-between py-2 px-3 bg-white/10/30 rounded">
                <Label className="text-white text-sm">{metric.replace(/([A-Z])/g, ' $1').trim()}</Label>
                <Switch
                  checked={config.metrics.engine[metric]}
                  onCheckedChange={() => toggleMetric('engine', metric)}
                />
              </div>
            ))}
          </TabsContent>

          <TabsContent value="tires" className="space-y-2 mt-4">
            {Object.keys(config.metrics.tires).map((metric) => (
              <div key={metric} className="flex items-center justify-between py-2 px-3 bg-white/10/30 rounded">
                <Label className="text-white text-sm">{metric.replace(/([A-Z])/g, ' $1').trim().toUpperCase()}</Label>
                <Switch
                  checked={config.metrics.tires[metric]}
                  onCheckedChange={() => toggleMetric('tires', metric)}
                />
              </div>
            ))}
          </TabsContent>

          <TabsContent value="suspension" className="space-y-2 mt-4">
            {Object.keys(config.metrics.suspension).map((metric) => (
              <div key={metric} className="flex items-center justify-between py-2 px-3 bg-white/10/30 rounded">
                <Label className="text-white text-sm">{metric.replace(/([A-Z])/g, ' $1').trim().toUpperCase()}</Label>
                <Switch
                  checked={config.metrics.suspension[metric]}
                  onCheckedChange={() => toggleMetric('suspension', metric)}
                />
              </div>
            ))}
          </TabsContent>

          <TabsContent value="timing" className="space-y-2 mt-4">
            {Object.keys(config.metrics.timing).map((metric) => (
              <div key={metric} className="flex items-center justify-between py-2 px-3 bg-white/10/30 rounded">
                <Label className="text-white text-sm">{metric.replace(/([A-Z])/g, ' $1').trim()}</Label>
                <Switch
                  checked={config.metrics.timing[metric]}
                  onCheckedChange={() => toggleMetric('timing', metric)}
                />
              </div>
            ))}
          </TabsContent>

          <TabsContent value="other" className="space-y-2 mt-4">
            {Object.keys(config.metrics.other).map((metric) => (
              <div key={metric} className="flex items-center justify-between py-2 px-3 bg-white/10/30 rounded">
                <Label className="text-white text-sm">{metric.replace(/([A-Z])/g, ' $1').trim()}</Label>
                <Switch
                  checked={config.metrics.other[metric]}
                  onCheckedChange={() => toggleMetric('other', metric)}
                />
              </div>
            ))}
            <div className="flex items-center justify-between py-2 px-3 bg-white/10/30 rounded">
              <div className="flex flex-col">
                <Label className="text-white text-sm italic">Traction Circle</Label>
                <span className="text-[10px] text-cyan-500/80 font-mono">G-G Diagram & Driver DNA</span>
              </div>
              <Switch
                checked={config.showTractionCircle}
                onCheckedChange={(checked) => updateConfig({ showTractionCircle: checked })}
              />
            </div>
          </TabsContent>
        </Tabs>

        {/* Launch Button */}
        <Button
          onClick={handleLaunch}
          className="w-full bg-cyan-600 hover:bg-cyan-700 text-white font-semibold py-6"
        >
          <Monitor className="w-5 h-5 mr-2" />
          Launch Overlay Window
        </Button>

        <div className="bg-cyan-500/10 border border-cyan-500/30 rounded-lg p-3">
          <p className="text-cyan-400 text-xs leading-relaxed">
            <strong>💡 Tip:</strong> Run your game in windowed borderless mode, then position the overlay window over the game. 
            The overlay is draggable and will stay on top. Make sure to enable UDP telemetry output in your game settings.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}