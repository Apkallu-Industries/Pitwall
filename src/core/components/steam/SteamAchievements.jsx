import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@core/components/ui/tabs";
import { Trophy, CheckCircle2, Lock, Loader2 } from 'lucide-react';
import { ScrollArea } from "@core/components/ui/scroll-area";

const RACING_GAME_IDS = {
  'Assetto Corsa Competizione': 805550,
  'Assetto Corsa': 244210,
  'Project Motor Racing': 299970,
  'Le Mans Ultimate': 2207900,
  'iRacing': 266410,
};

export default function SteamAchievements({ ownedGames }) {
  const [selectedGame, setSelectedGame] = useState(null);
  const [achievements, setAchievements] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const racingGames = ownedGames?.racing_games || [];

  useEffect(() => {
    if (racingGames.length > 0 && !selectedGame) {
      const firstGame = racingGames[0];
      setSelectedGame(firstGame);
      loadAchievements(firstGame.appid);
    }
  }, [racingGames]);

  const loadAchievements = async (appId) => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/functions/steam-get-achievements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appId })
      });
      const data = await response.json();
      setAchievements(data);
    } catch (error) {
      console.error('Failed to load achievements:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGameChange = (game) => {
    setSelectedGame(game);
    loadAchievements(game.appid);
  };

  if (racingGames.length === 0) {
    return (
      <Card className="bg-white/5/50 border-white/10">
        <CardContent className="py-12 text-center">
          <Trophy className="w-12 h-12 text-white/40 mx-auto mb-3" />
          <p className="text-white/60">No racing games found in your Steam library</p>
        </CardContent>
      </Card>
    );
  }

  const achievedCount = achievements?.achievements?.filter(a => a.achieved === 1).length || 0;
  const totalCount = achievements?.achievements?.length || 0;
  const percentage = totalCount > 0 ? Math.round((achievedCount / totalCount) * 100) : 0;

  return (
    <Card className="bg-white/5/50 border-white/10">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
          <Trophy className="w-5 h-5 text-amber-500" />
          Steam Achievements
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Game Selector */}
        <Tabs value={selectedGame?.appid?.toString()} onValueChange={(appId) => {
          const game = racingGames.find(g => g.appid === parseInt(appId));
          if (game) handleGameChange(game);
        }}>
          <TabsList className="bg-white/10 w-full grid grid-cols-2 md:grid-cols-4">
            {racingGames.map((game) => (
              <TabsTrigger 
                key={game.appid} 
                value={game.appid.toString()}
                className="data-[state=active]:bg-amber-500/20 data-[state=active]:text-amber-400 text-xs"
              >
                {game.name.split(' ')[0]}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {isLoading ? (
          <div className="py-12 flex items-center justify-center">
            <Loader2 className="w-8 h-8 text-white/40 animate-spin" />
          </div>
        ) : achievements?.achievements ? (
          <>
            {/* Progress */}
            <div className="p-4 bg-white/10/30 rounded-lg border border-white/15">
              <div className="flex items-center justify-between mb-2">
                <span className="text-white font-medium">Progress</span>
                <span className="text-amber-400 font-bold">{percentage}%</span>
              </div>
              <div className="w-full bg-white/30 rounded-full h-2">
                <div 
                  className="bg-gradient-to-r from-amber-500 to-amber-600 h-2 rounded-full transition-all"
                  style={{ width: `${percentage}%` }}
                />
              </div>
              <div className="text-white/80 text-sm mt-2">
                {achievedCount} of {totalCount} achievements unlocked
              </div>
            </div>

            {/* Achievements List */}
            <ScrollArea className="h-[400px]">
              <div className="space-y-2">
                {achievements.achievements
                  .sort((a, b) => b.achieved - a.achieved)
                  .map((achievement, idx) => (
                  <div
                    key={idx}
                    className={`flex items-start gap-3 p-3 rounded-lg border transition-all ${
                      achievement.achieved === 1
                        ? 'bg-amber-500/10 border-amber-500/30'
                        : 'bg-white/10/30 border-white/15/50 opacity-60'
                    }`}
                  >
                    <div className="flex-shrink-0 mt-0.5">
                      {achievement.achieved === 1 ? (
                        <CheckCircle2 className="w-5 h-5 text-amber-400" />
                      ) : (
                        <Lock className="w-5 h-5 text-white/40" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-white text-sm">
                        {achievement.apiname?.replace(/_/g, ' ') || `Achievement ${idx + 1}`}
                      </div>
                      {achievement.description && (
                        <div className="text-xs text-white/80 mt-1">
                          {achievement.description}
                        </div>
                      )}
                      {achievement.achieved === 1 && achievement.unlocktime && (
                        <div className="text-xs text-amber-500 mt-1">
                          Unlocked {new Date(achievement.unlocktime * 1000).toLocaleDateString()}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </>
        ) : (
          <div className="py-12 text-center text-white/60">
            No achievement data available
          </div>
        )}
      </CardContent>
    </Card>
  );
}