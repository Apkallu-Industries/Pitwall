import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Button } from "@core/components/ui/button";
import { Badge } from "@core/components/ui/badge";
import { AlertCircle, CheckCircle2, Loader2, RefreshCw } from 'lucide-react';
import { apiClient } from '@/api/apiClient';

export default function SteamDiagnostics() {
  const [testing, setTesting] = useState(false);
  const [results, setResults] = useState(null);
  const [isElectron, setIsElectron] = useState(false);

  useEffect(() => {
    const electronMode = typeof window !== 'undefined' && window.electronAPI;
    setIsElectron(electronMode);
  }, []);

  const runDiagnostics = async () => {
    setTesting(true);
    const diagnostics = {};

    try {
      // Check if user is logged in
      try {
        const user = await apiClient.auth.me();
        diagnostics.userLoggedIn = { status: 'success', data: { email: user.email, hasSteamId: !!user.steam_id, steamId: user.steam_id } };
      } catch (error) {
        diagnostics.userLoggedIn = { status: 'error', error: error.message };
      }

      // Test Steam API key
      try {
        const statsResponse = await fetch('/api/functions/steam-get-player-stats', { method: 'POST' });
        const stats = await statsResponse.json();
        diagnostics.steamApiKey = stats.error ? 
          { status: 'error', error: stats.error } : 
          { status: 'success', data: 'API key working' };
      } catch (error) {
        diagnostics.steamApiKey = { status: 'error', error: error.message };
      }

      // Test game detection
      try {
        const gameResponse = await fetch('/api/functions/steam-get-current-game', { method: 'POST' });
        const gameData = await gameResponse.json();
        diagnostics.gameDetection = gameData.error ? 
          { status: 'error', error: gameData.error } : 
          { status: 'success', data: gameData };
      } catch (error) {
        diagnostics.gameDetection = { status: 'error', error: error.message };
      }

      // Test owned games
      try {
        const gamesResponse = await fetch('/api/functions/steam-get-owned-games', { method: 'POST' });
        const gamesData = await gamesResponse.json();
        diagnostics.ownedGames = gamesData.error ? 
          { status: 'error', error: gamesData.error } : 
          { status: 'success', data: `${gamesData.total_games || 0} games, ${gamesData.racing_games?.length || 0} racing` };
      } catch (error) {
        diagnostics.ownedGames = { status: 'error', error: error.message };
      }

      setResults(diagnostics);
    } catch (error) {
      console.error('Diagnostics failed:', error);
    } finally {
      setTesting(false);
    }
  };

  return (
    <Card className="bg-white/5/50 border-white/10">
      <CardHeader className="pb-4">
        <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-amber-500" />
          Steam Diagnostics
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {isElectron && (
          <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-3">
            <p className="text-blue-400 text-sm">
              <strong>Desktop Mode:</strong> Steam integration is available. Sign in to sync achievements and profile data.
            </p>
          </div>
        )}
        <Button
          onClick={runDiagnostics}
          disabled={testing}
          className="w-full"
        >
          {testing ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Running Tests...
            </>
          ) : (
            <>
              <RefreshCw className="w-4 h-4 mr-2" />
              Run Diagnostics
            </>
          )}
        </Button>

        {results && (
          <div className="space-y-3">
            {Object.entries(results).map(([test, result]) => (
              <div key={test} className="p-3 bg-white/10/30 rounded-lg border border-white/15">
                <div className="flex items-start gap-3">
                  {result.status === 'success' ? (
                    <CheckCircle2 className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-red-400 mt-0.5 flex-shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-white font-medium text-sm capitalize">
                        {test.replace(/([A-Z])/g, ' $1').trim()}
                      </span>
                      <Badge className={result.status === 'success' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}>
                        {result.status}
                      </Badge>
                    </div>
                    {result.error ? (
                      <p className="text-xs text-red-400">{result.error}</p>
                    ) : (
                      <p className="text-xs text-white/80">
                        {typeof result.data === 'object' ? JSON.stringify(result.data, null, 2) : result.data}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="text-xs text-white/60 space-y-1 mt-4 p-3 bg-white/10/20 rounded-lg">
          <p className="font-medium text-white/80 mb-2">Common Issues:</p>
          <p>• <strong>API Key Error:</strong> STEAM_API_KEY secret not configured</p>
          <p>• <strong>Not Logged In:</strong> Complete Steam authentication first</p>
          <p>• <strong>No Steam ID:</strong> Re-authenticate with Steam</p>
          <p>• <strong>Game Not Detected:</strong> Make sure game is running and Steam is online</p>
        </div>
      </CardContent>
    </Card>
  );
}