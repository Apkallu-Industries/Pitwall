import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { Button } from "@core/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@core/components/ui/tabs";
import { 
  Settings2, 
  Gauge, 
  Wind, 
  CircleDot,
  Thermometer,
  ArrowUp,
  ArrowDown,
  TrendingUp,
  Download,
  Save,
  Copy,
  Sparkles
} from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/api/apiClient';
import AdvancedSetupConfigurator from './AdvancedSetupConfigurator';

export default function SetupConfiguration({ configurations, game, sessionId, trackName, carName, unitSystem = 'imperial' }) {
  const [selectedConfig, setSelectedConfig] = useState(0);
  const [showAdvanced, setShowAdvanced] = useState(false);

  if (!configurations || configurations.length === 0) return null;

  const config = configurations[selectedConfig];

  const handleSaveConfiguration = async () => {
    const config = configurations[selectedConfig];
    try {
      await apiClient.entities.SavedConfiguration.create({
        setup_session_id: sessionId,
        game,
        track_name: trackName,
        car_name: carName,
        variant: config.variant,
        configuration: config
      });
      toast.success('Configuration saved!');
    } catch (_error) {
      toast.error('Failed to save configuration');
    }
  };

  const handleCopyConfiguration = () => {
    const config = configurations[selectedConfig];
    navigator.clipboard.writeText(JSON.stringify(config, null, 2));
    toast.success('Configuration copied to clipboard!');
  };

  const handleDownloadConfiguration = () => {
    const config = configurations[selectedConfig];
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${carName}_${trackName}_${config.variant}.json`.replace(/\s+/g, '_');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('Configuration downloaded!');
  };

  const formatPressure = (val) => {
    if (val === undefined || val === null || val === '') return '—';
    const num = Number(val);
    if (Number.isNaN(num)) return val;
    if (unitSystem === 'metric') {
      return `${(num / 14.5038).toFixed(2)} bar`;
    }
    return `${num.toFixed(1)} psi`;
  };

  const getVariantColor = (variant) => {
    switch (variant) {
      case 'balanced': return 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30';
      case 'stable': return 'bg-green-500/20 text-green-400 border-green-500/30';
      case 'aggressive': return 'bg-rose-500/20 text-rose-400 border-rose-500/30';
      case 'qualifying': return 'bg-purple-500/20 text-purple-400 border-purple-500/30';
      default: return 'bg-amber-500/20 text-amber-400 border-amber-500/30';
    }
  };

  return (
    <div className="space-y-4">
      {/* Variant Selector */}
      {configurations.length > 1 && (
        <Card className="bg-white/5/50 border-white/10 backdrop-blur">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-amber-500" />
                Setup Variations
              </CardTitle>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="border-purple-500/30 text-purple-400 hover:bg-purple-500/10"
              >
                <Sparkles className="w-4 h-4 mr-1" />
                {showAdvanced ? 'Hide' : 'Show'} Advanced
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {configurations.map((cfg, idx) => (
                <button
                  key={idx}
                  onClick={() => setSelectedConfig(idx)}
                  className={`px-4 py-2 rounded-lg border transition-all ${
                    selectedConfig === idx
                      ? getVariantColor(cfg.variant)
                      : 'bg-white/10 border-white/15 text-white/80 hover:border-white/40'
                  }`}
                >
                  <div className="font-medium capitalize">{cfg.variant}</div>
                  <div className="text-xs mt-1 opacity-75">{cfg.description}</div>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Advanced Configurator */}
      {showAdvanced && (
        <AdvancedSetupConfigurator
          config={config}
          game={game}
          sessionId={sessionId}
          trackName={trackName}
          carName={carName}
        />
      )}

      {/* Configuration Details */}
      <Card className="bg-gradient-to-br from-zinc-900 to-zinc-900/50 border-white/10 backdrop-blur">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <CardTitle className="text-xl font-semibold text-white flex items-center gap-2">
              <Settings2 className="w-6 h-6 text-rose-500" />
              {config.name}
            </CardTitle>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={handleSaveConfiguration}
                className="border-green-500/30 text-green-400 hover:bg-green-500/10"
              >
                <Save className="w-4 h-4 mr-1" />
                Save
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleCopyConfiguration}
                className="border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/10"
              >
                <Copy className="w-4 h-4 mr-1" />
                Copy
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleDownloadConfiguration}
                className="border-amber-500/30 text-amber-400 hover:bg-amber-500/10"
              >
                <Download className="w-4 h-4 mr-1" />
                Export JSON
              </Button>
              <Badge className={getVariantColor(config.variant)}>
                {config.variant}
              </Badge>
            </div>
          </div>
          <p className="text-white/80 text-sm mt-2">{config.description}</p>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="suspension" className="w-full">
            <TabsList className="bg-white/10 w-full grid grid-cols-5 mb-4">
              <TabsTrigger value="suspension" className="data-[state=active]:bg-rose-500/20">
                Suspension
              </TabsTrigger>
              <TabsTrigger value="dampers" className="data-[state=active]:bg-rose-500/20">
                Dampers
              </TabsTrigger>
              <TabsTrigger value="aero" className="data-[state=active]:bg-rose-500/20">
                Aero
              </TabsTrigger>
              <TabsTrigger value="diff" className="data-[state=active]:bg-rose-500/20">
                Differential
              </TabsTrigger>
              <TabsTrigger value="tires" className="data-[state=active]:bg-rose-500/20">
                Tires
              </TabsTrigger>
            </TabsList>

            {/* Suspension */}
            <TabsContent value="suspension" className="space-y-4">
              {config.suspension && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <h3 className="text-white font-medium flex items-center gap-2">
                        <Settings2 className="w-4 h-4 text-cyan-500" />
                        Springs
                      </h3>
                      <div className="space-y-2 pl-6">
                        <div className="flex justify-between items-center">
                          <span className="text-white/80 text-sm">Front</span>
                          <span className="text-white font-mono">{config.suspension.springs.front}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-white/80 text-sm">Rear</span>
                          <span className="text-white font-mono">{config.suspension.springs.rear}</span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <h3 className="text-white font-medium flex items-center gap-2">
                        <Settings2 className="w-4 h-4 text-amber-500" />
                        Anti-Roll Bars
                      </h3>
                      <div className="space-y-2 pl-6">
                        <div className="flex justify-between items-center">
                          <span className="text-white/80 text-sm">Front</span>
                          <span className="text-white font-mono">{config.suspension.arbs.front}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-white/80 text-sm">Rear</span>
                          <span className="text-white font-mono">{config.suspension.arbs.rear}</span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <h3 className="text-white font-medium flex items-center gap-2">
                        <ArrowDown className="w-4 h-4 text-green-500" />
                        Ride Height
                      </h3>
                      <div className="space-y-2 pl-6">
                        <div className="flex justify-between items-center">
                          <span className="text-white/80 text-sm">Front</span>
                          <span className="text-white font-mono">{config.suspension.rideHeight.front}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-white/80 text-sm">Rear</span>
                          <span className="text-white font-mono">{config.suspension.rideHeight.rear}</span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <h3 className="text-white font-medium flex items-center gap-2">
                        <Settings2 className="w-4 h-4 text-purple-500" />
                        Camber
                      </h3>
                      <div className="space-y-2 pl-6">
                        <div className="flex justify-between items-center">
                          <span className="text-white/80 text-sm">Front</span>
                          <span className="text-white font-mono">{config.suspension.camber.front}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-white/80 text-sm">Rear</span>
                          <span className="text-white font-mono">{config.suspension.camber.rear}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {config.suspension.toe && (
                    <div className="space-y-3 pt-2">
                      <h3 className="text-white font-medium flex items-center gap-2">
                        <Settings2 className="w-4 h-4 text-rose-500" />
                        Toe
                      </h3>
                      <div className="grid grid-cols-2 gap-4 pl-6">
                        <div className="flex justify-between items-center">
                          <span className="text-white/80 text-sm">Front</span>
                          <span className="text-white font-mono">{config.suspension.toe.front}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-white/80 text-sm">Rear</span>
                          <span className="text-white font-mono">{config.suspension.toe.rear}</span>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}
            </TabsContent>

            {/* Dampers */}
            <TabsContent value="dampers" className="space-y-4">
              {config.dampers && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <h3 className="text-white font-medium flex items-center gap-2">
                      <ArrowDown className="w-4 h-4 text-cyan-500" />
                      Bump (Compression)
                    </h3>
                    <div className="space-y-2 pl-6">
                      <div className="flex justify-between items-center">
                        <span className="text-white/80 text-sm">Front</span>
                        <span className="text-white font-mono">{config.dampers.bump.front}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-white/80 text-sm">Rear</span>
                        <span className="text-white font-mono">{config.dampers.bump.rear}</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-white font-medium flex items-center gap-2">
                      <ArrowUp className="w-4 h-4 text-amber-500" />
                      Rebound (Extension)
                    </h3>
                    <div className="space-y-2 pl-6">
                      <div className="flex justify-between items-center">
                        <span className="text-white/80 text-sm">Front</span>
                        <span className="text-white font-mono">{config.dampers.rebound.front}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-white/80 text-sm">Rear</span>
                        <span className="text-white font-mono">{config.dampers.rebound.rear}</span>
                      </div>
                    </div>
                  </div>

                  {config.dampers.fastBump && (
                    <>
                      <div className="space-y-3">
                        <h3 className="text-white font-medium flex items-center gap-2">
                          <ArrowDown className="w-4 h-4 text-green-500" />
                          Fast Bump
                        </h3>
                        <div className="space-y-2 pl-6">
                          <div className="flex justify-between items-center">
                            <span className="text-white/80 text-sm">Front</span>
                            <span className="text-white font-mono">{config.dampers.fastBump.front}</span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-white/80 text-sm">Rear</span>
                            <span className="text-white font-mono">{config.dampers.fastBump.rear}</span>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-3">
                        <h3 className="text-white font-medium flex items-center gap-2">
                          <ArrowUp className="w-4 h-4 text-purple-500" />
                          Fast Rebound
                        </h3>
                        <div className="space-y-2 pl-6">
                          <div className="flex justify-between items-center">
                            <span className="text-white/80 text-sm">Front</span>
                            <span className="text-white font-mono">{config.dampers.fastRebound.front}</span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-white/80 text-sm">Rear</span>
                            <span className="text-white font-mono">{config.dampers.fastRebound.rear}</span>
                          </div>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}
            </TabsContent>

            {/* Aero */}
            <TabsContent value="aero" className="space-y-4">
              {config.aero && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-3">
                    <h3 className="text-white font-medium flex items-center gap-2">
                      <Wind className="w-4 h-4 text-cyan-500" />
                      Front Wing
                    </h3>
                    <div className="pl-6">
                      <span className="text-white font-mono text-xl">{config.aero.frontWing}</span>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-white font-medium flex items-center gap-2">
                      <Wind className="w-4 h-4 text-amber-500" />
                      Rear Wing
                    </h3>
                    <div className="pl-6">
                      <span className="text-white font-mono text-xl">{config.aero.rearWing}</span>
                    </div>
                  </div>

                  {config.aero.splitter && (
                    <div className="space-y-3">
                      <h3 className="text-white font-medium flex items-center gap-2">
                        <Wind className="w-4 h-4 text-green-500" />
                        Splitter
                      </h3>
                      <div className="pl-6">
                        <span className="text-white font-mono text-xl">{config.aero.splitter}</span>
                      </div>
                    </div>
                  )}

                  {config.aero.brakeDucts && (
                    <div className="space-y-3">
                      <h3 className="text-white font-medium flex items-center gap-2">
                        <Gauge className="w-4 h-4 text-rose-500" />
                        Brake Ducts
                      </h3>
                      <div className="space-y-2 pl-6">
                        <div className="flex justify-between items-center">
                          <span className="text-white/80 text-sm">Front</span>
                          <span className="text-white font-mono">{config.aero.brakeDucts.front}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-white/80 text-sm">Rear</span>
                          <span className="text-white font-mono">{config.aero.brakeDucts.rear}</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </TabsContent>

            {/* Differential */}
            <TabsContent value="diff" className="space-y-4">
              {config.differential && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-3">
                    <h3 className="text-white font-medium flex items-center gap-2">
                      <CircleDot className="w-4 h-4 text-cyan-500" />
                      Preload
                    </h3>
                    <div className="pl-6">
                      <span className="text-white font-mono text-xl">{config.differential.preload}</span>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-white font-medium flex items-center gap-2">
                      <CircleDot className="w-4 h-4 text-green-500" />
                      Power Lock
                    </h3>
                    <div className="pl-6">
                      <span className="text-white font-mono text-xl">{config.differential.power}%</span>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-white font-medium flex items-center gap-2">
                      <CircleDot className="w-4 h-4 text-amber-500" />
                      Coast Lock
                    </h3>
                    <div className="pl-6">
                      <span className="text-white font-mono text-xl">{config.differential.coast}%</span>
                    </div>
                  </div>
                </div>
              )}
            </TabsContent>

            {/* Tires */}
            <TabsContent value="tires" className="space-y-4">
              {config.tires && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <h3 className="text-white font-medium flex items-center gap-2">
                      <Gauge className="w-4 h-4 text-cyan-500" />
                      Tire Pressures ({unitSystem === 'metric' ? 'bar' : 'PSI'})
                    </h3>
                    <div className="grid grid-cols-2 gap-3 pl-6">
                      <div className="space-y-1">
                        <div className="text-white/60 text-xs">Front Left</div>
                        <div className="text-white font-mono">{formatPressure(config.tires.pressures.fl)}</div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-white/60 text-xs">Front Right</div>
                        <div className="text-white font-mono">{formatPressure(config.tires.pressures.fr)}</div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-white/60 text-xs">Rear Left</div>
                        <div className="text-white font-mono">{formatPressure(config.tires.pressures.rl)}</div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-white/60 text-xs">Rear Right</div>
                        <div className="text-white font-mono">{formatPressure(config.tires.pressures.rr)}</div>
                      </div>
                    </div>
                  </div>

                  {config.tires.compound && (
                    <div className="space-y-3">
                      <h3 className="text-white font-medium flex items-center gap-2">
                        <Thermometer className="w-4 h-4 text-rose-500" />
                        Tire Compound
                      </h3>
                      <div className="pl-6">
                        <span className="text-white font-mono text-xl capitalize">{config.tires.compound}</span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </TabsContent>
          </Tabs>

          {/* Trade-offs */}
          {config.tradeoffs && (
            <div className="mt-6 p-4 bg-white/10/30 rounded-lg border border-white/15">
              <h3 className="text-white font-medium mb-2">Setup Trade-offs</h3>
              <ul className="space-y-1 text-sm text-white/80">
                {config.tradeoffs.map((tradeoff, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-amber-500 mt-1">•</span>
                    {tradeoff}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}