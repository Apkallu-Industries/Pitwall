import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { Button } from "@core/components/ui/button";
import { Gamepad2, RefreshCw, FolderOpen, Download } from 'lucide-react';
import { toast } from 'sonner';
import LiveTelemetry from './LiveTelemetry';

const GAME_CONFIGS = {
  acc: {
    name: 'Assetto Corsa Competizione',
    color: 'purple',
    telemetryType: 'shared_memory',
    defaultPort: 9996,
    fileFormats: ['.ld', '.ldx', '.csv'],
    features: ['live_telemetry', 'auto_import', 'achievements']
  },
  acevo: {
    name: 'Assetto Corsa EVO',
    color: 'rose',
    telemetryType: 'shared_memory',
    defaultPort: 9996,
    fileFormats: ['.ld', '.ldx', '.csv'],
    features: ['live_telemetry', 'auto_import']
  },
  lmu: {
    name: 'Le Mans Ultimate',
    color: 'cyan',
    telemetryType: 'udp',
    defaultPort: 5606,
    fileFormats: ['.ld', '.ldx', '.csv'],
    features: ['live_telemetry', 'auto_import']
  },
  pmr: {
    name: 'Project Motor Racing',
    color: 'amber',
    telemetryType: 'udp',
    defaultPort: 7576,
    fileFormats: ['.csv'],
    features: ['live_telemetry', 'auto_import']
  },
  iracing: {
    name: 'iRacing',
    color: 'emerald',
    telemetryType: 'sdk',
    defaultPort: null,
    fileFormats: ['.ibt', '.csv'],
    features: ['auto_import']
  }
};

export default function MultiSimRouter({ currentGame, onAnalyze }) {
  const [gamePaths, setGamePaths] = useState([]);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    loadGamePaths();
  }, []);

  const loadGamePaths = async () => {
    // Skip in desktop where Steam integration is handled natively
    if (typeof window !== 'undefined' && window.electronAPI) {
      return;
    }

    // In dev browser there is no functions backend; avoid noisy 404s
    if (import.meta?.env?.DEV) {
      return;
    }

    try {
      const response = await fetch('/api/functions/steam-get-game-paths', { method: 'POST' });
      if (!response.ok) {
        console.warn('Steam game paths endpoint unavailable, skipping.');
        return;
      }

      const data = await response.json().catch(() => ({ games: [] }));
      if (data.games) {
        setGamePaths(data.games);
      }
    } catch (error) {
      console.error('Failed to load game paths:', error);
    }
  };

  const handleAutoImport = async () => {
    setImporting(true);
    toast.info('Scanning for telemetry files...');

    try {
      // This would need backend implementation to scan filesystem
      toast.warning('Auto-import requires desktop companion app for file system access');
    } catch (_error) {
      toast.error('Failed to import telemetry files');
    } finally {
      setImporting(false);
    }
  };

  const config = currentGame ? GAME_CONFIGS[currentGame.gameCode] : null;

  if (!currentGame) {
    return (
      <Card className="bg-white/5/50 border-white/10 backdrop-blur">
        <CardContent className="py-12 text-center">
          <Gamepad2 className="w-16 h-16 text-white/30 mx-auto mb-4" />
          <h3 className="text-white/80 font-medium mb-2">No Game Detected</h3>
          <p className="text-white/40 text-sm max-w-xs mx-auto">
            Launch one of your racing sims to enable live telemetry and auto-import
          </p>
          {gamePaths.length > 0 && (
            <div className="mt-6">
              <p className="text-white/60 text-xs mb-3">Detected Games:</p>
              <div className="flex flex-wrap gap-2 justify-center">
                {gamePaths.map(game => (
                  <Badge key={game.appid} className="bg-white/10 text-white/80">
                    {game.name}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Active Game Header */}
      <Card className={`bg-gradient-to-r from-${config.color}-500/10 to-${config.color}-600/10 border-${config.color}-500/30 backdrop-blur`}>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-medium text-white flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Gamepad2 className={`w-5 h-5 text-${config.color}-400`} />
              <span>{config.name} Active</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge className={`bg-${config.color}-500/20 text-${config.color}-400 border-${config.color}-500/30`}>
                {config.telemetryType === 'shared_memory' ? 'Shared Memory' :
                  config.telemetryType === 'udp' ? 'UDP Stream' : 'SDK'}
              </Badge>
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleAutoImport(currentGame.gameCode)}
                disabled={importing}
                className={`border-${config.color}-500/30 text-${config.color}-400 hover:bg-${config.color}-500/10`}
              >
                {importing ? (
                  <>
                    <RefreshCw className="w-3 h-3 mr-2 animate-spin" />
                    Scanning...
                  </>
                ) : (
                  <>
                    <Download className="w-3 h-3 mr-2" />
                    Auto-Import
                  </>
                )}
              </Button>
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <p className="text-white/60 text-xs mb-1">Telemetry Type</p>
              <p className={`text-${config.color}-400 font-medium`}>{config.telemetryType.toUpperCase()}</p>
            </div>
            <div>
              <p className="text-white/60 text-xs mb-1">Supported Formats</p>
              <p className="text-white font-mono text-xs">{config.fileFormats.join(', ')}</p>
            </div>
            <div>
              <p className="text-white/60 text-xs mb-1">Default Port</p>
              <p className="text-white font-mono">{config.defaultPort || 'N/A'}</p>
            </div>
            <div>
              <p className="text-white/60 text-xs mb-1">Features</p>
              <p className="text-white text-xs capitalize">{config.features.join(', ').replace(/_/g, ' ')}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Live Telemetry */}
      {config.features.includes('live_telemetry') && (
        <LiveTelemetry
          game={currentGame.gameCode}
          onAnalyze={onAnalyze}
        />
      )}

      {/* Auto-Import Instructions */}
      <Card className="bg-white/5/50 border-white/10 backdrop-blur">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
            <FolderOpen className="w-5 h-5 text-amber-500" />
            Telemetry Auto-Import
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
            <p className="text-amber-400 text-sm font-medium mb-1">Desktop App Required</p>
            <p className="text-white/80 text-xs">
              Web apps cannot access your file system. Install the DDRE Desktop Companion to enable:
            </p>
            <ul className="text-white/60 text-xs mt-2 space-y-1 ml-4 list-disc">
              <li>Automatic telemetry folder detection</li>
              <li>Background session monitoring</li>
              <li>One-click import of new sessions</li>
            </ul>
          </div>

          <div className="text-xs text-white/60 space-y-1">
            <p><strong className="text-white/80">Current Workaround:</strong> Manually upload telemetry files using the upload button above</p>
            <p className="pt-2"><strong className="text-white/80">{config.name} Telemetry Location:</strong></p>
            <p className="font-mono text-white/40 bg-black px-2 py-1 rounded">
              {gamePaths.find(g => g.code === currentGame.gameCode)?.telemetryPath || 'Path not detected'}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}