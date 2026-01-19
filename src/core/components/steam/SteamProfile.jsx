import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@core/components/ui/avatar";
import { Loader2, Clock, Gamepad2, Trophy, ExternalLink } from 'lucide-react';
import { apiClient } from '@/api/apiClient';
import SteamConnectPrompt from './SteamConnectPrompt';
import SteamAchievements from './SteamAchievements';

export default function SteamProfile() {
  const [profile, setProfile] = useState(null);
  const [ownedGames, setOwnedGames] = useState(null);
  const [recentGames, setRecentGames] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isElectron, setIsElectron] = useState(false);

  useEffect(() => {
    // Check if running in Electron
    const electronMode = typeof window !== 'undefined' && window.electronAPI;
    setIsElectron(electronMode);
    
    if (!electronMode) {
      loadSteamData();
    } else {
      setIsLoading(false);
    }
  }, []);

  const loadSteamData = async () => {
    try {
      const user = await apiClient.auth.me();
      if (!user?.steam_id) {
        console.log('No Steam ID found for user');
        setIsLoading(false);
        return;
      }

      console.log('Loading Steam data for Steam ID:', user.steam_id);

      const [statsResponse, gamesResponse] = await Promise.all([
        fetch('/api/functions/steam-get-player-stats', { method: 'POST' }),
        fetch('/api/functions/steam-get-owned-games', { method: 'POST' })
      ]);

      const stats = await statsResponse.json();
      const games = await gamesResponse.json();

      console.log('Steam API responses:', { stats, games });

      if (stats.error) {
        console.error('Steam stats error:', stats.error);
      }
      
      if (games.error) {
        console.error('Steam games error:', games.error);
      }

      if (stats.error || games.error) {
        setIsLoading(false);
        return;
      }

      setProfile(stats.profile);
      setRecentGames(stats.recent_games || []);
      setOwnedGames(games);
    } catch (error) {
      console.error('Failed to load Steam data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const formatPlaytime = (minutes) => {
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    return `${hours}h`;
  };

  if (isLoading) {
    return (
      <Card className="bg-white/5/50 border-white/10">
        <CardContent className="py-12 flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-white/40 animate-spin" />
        </CardContent>
      </Card>
    );
  }

  if (isElectron) {
    return (
      <Card className="bg-blue-500/10 border-blue-500/30">
        <CardHeader>
          <CardTitle className="text-sm font-medium text-blue-400 flex items-center gap-2">
            <Gamepad2 className="w-4 h-4" />
            Steam Integration (Desktop Mode)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-white/80 text-sm">
            Steam profile features are not available in desktop mode. The app uses native telemetry adapters instead.
          </p>
          <div className="bg-white/10 rounded-lg p-3 space-y-2">
            <p className="text-white text-xs font-medium">Available Features:</p>
            <ul className="text-white/80 text-xs space-y-1 list-disc list-inside">
              <li>Direct UDP/WebSocket telemetry capture</li>
              <li>Local MongoDB session storage</li>
              <li>Game detection via telemetry packets</li>
              <li>No external API dependencies</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!profile) {
    return (
      <div className="space-y-4">
        <Card className="bg-amber-500/10 border-amber-500/30">
            <CardContent className="py-4">
              <p className="text-amber-400 text-sm">
                ⚠️ No Steam profile found. You&apos;re logged in as a regular user, but haven&apos;t connected Steam yet.
              </p>
            </CardContent>
          </Card>
        <SteamConnectPrompt />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Profile Card */}
      <Card className="bg-gradient-to-br from-[#171a21] to-[#1b2838] border-white/10">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
            <Gamepad2 className="w-5 h-5 text-[#66c0f4]" />
            Steam Profile
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-start gap-4">
            <Avatar className="w-20 h-20 border-2 border-[#66c0f4]">
              <AvatarImage src={profile.avatarfull} alt={profile.personaname} />
              <AvatarFallback>{profile.personaname?.[0]}</AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <h3 className="text-xl font-bold text-white">{profile.personaname}</h3>
                <a
                  href={profile.profileurl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#66c0f4] hover:text-[#89d4f7] transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
              <div className="flex items-center gap-2 mt-2">
                <Badge className="bg-[#66c0f4]/20 text-[#66c0f4] border-[#66c0f4]/30">
                  {profile.communityvisibilitystate === 3 ? 'Public' : 'Private'}
                </Badge>
                {profile.timecreated && (
                  <span className="text-sm text-white/80">
                    Member since {new Date(profile.timecreated * 1000).getFullYear()}
                  </span>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Racing Games */}
      {ownedGames?.racing_games?.length > 0 && (
        <Card className="bg-white/5/50 border-white/10">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
              <Gamepad2 className="w-5 h-5 text-rose-500" />
              Your Racing Simulators ({ownedGames.racing_games.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {ownedGames.racing_games.map((game) => (
                <div
                  key={game.appid}
                  className="flex items-center gap-3 p-3 bg-white/10 rounded-lg border border-white/15"
                >
                  <img
                    src={`https://media.steampowered.com/steamcommunity/public/images/apps/${game.appid}/${game.img_icon_url}.jpg`}
                    alt={game.name}
                    className="w-12 h-12 rounded"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-white truncate">{game.name}</div>
                    <div className="text-sm text-white/80 flex items-center gap-2">
                      <Clock className="w-3 h-3" />
                      {formatPlaytime(game.playtime_forever)} total
                      {game.playtime_2weeks && (
                        <span className="text-cyan-400">
                          · {formatPlaytime(game.playtime_2weeks)} recent
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recent Activity */}
      {recentGames.length > 0 && (
        <Card className="bg-white/5/50 border-white/10">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-cyan-500" />
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {recentGames.slice(0, 5).map((game) => (
                <div
                  key={game.appid}
                  className="flex items-center justify-between p-2 bg-white/10/30 rounded border border-white/15/50"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={`https://media.steampowered.com/steamcommunity/public/images/apps/${game.appid}/${game.img_icon_url}.jpg`}
                      alt={game.name}
                      className="w-8 h-8 rounded"
                    />
                    <span className="text-white text-sm">{game.name}</span>
                  </div>
                  <div className="text-sm text-white/80">
                    {formatPlaytime(game.playtime_2weeks)} last 2 weeks
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stats Summary */}
      <Card className="bg-white/5/50 border-white/10">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-500" />
            Gaming Stats
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center p-3 bg-white/10/30 rounded-lg">
              <div className="text-2xl font-bold text-cyan-400">{ownedGames?.total_games || 0}</div>
              <div className="text-xs text-white/60 mt-1">Total Games</div>
            </div>
            <div className="text-center p-3 bg-white/10/30 rounded-lg">
              <div className="text-2xl font-bold text-rose-400">{ownedGames?.racing_games?.length || 0}</div>
              <div className="text-xs text-white/60 mt-1">Racing Sims</div>
            </div>
            <div className="text-center p-3 bg-white/10/30 rounded-lg">
              <div className="text-2xl font-bold text-amber-400">{recentGames.length}</div>
              <div className="text-xs text-white/60 mt-1">Recent Games</div>
            </div>
            <div className="text-center p-3 bg-white/10/30 rounded-lg">
              <div className="text-2xl font-bold text-purple-400">
                {formatPlaytime(recentGames.reduce((sum, g) => sum + (g.playtime_2weeks || 0), 0))}
              </div>
              <div className="text-xs text-white/60 mt-1">Last 2 Weeks</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Achievements */}
      <SteamAchievements ownedGames={ownedGames} />
    </div>
  );
}