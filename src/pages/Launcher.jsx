import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import {
  Trophy,
  Activity,
  Zap,
  ChevronRight,
  ChevronLeft,
  Play,
  Monitor,
  BarChart3,
  Calendar,
  Settings,
  History,
  Wifi,
  Cpu,
  Save,
  Volume2,
  RefreshCw,
  Brain,
  Network,
  UserCircle,
  ShieldCheck
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@core/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@core/components/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@core/components/ui/tooltip";
import { Label } from "@core/components/ui/label";
import { Input } from "@core/components/ui/input";
import { Switch } from "@core/components/ui/switch";
import { Button } from "@core/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@core/components/ui/tabs";
import DriverSettings from '@core/components/setup/DriverSettings';
import AudioDeviceSettings from '@core/components/setup/AudioDeviceSettings';
import OnboardingWizard from '@core/components/setup/OnboardingWizard';
import RankCup from '@core/components/dashboard/RankCup';
import { synthesizeWithElevenLabs, synthesizeWithBrowser, speak as ttsSpeak, TTS_ENGINES, getActiveEngine, setActiveEngine, getPiperStatus, installPiper, getBrowserVoices } from '@/lib/ttsClient';
import { toast } from 'sonner';
import CollectiveScorePanel from '@core/components/dashboard/CollectiveScorePanel';
import { apiClient } from '@/api/apiClient';
import { useQuery } from '@tanstack/react-query';
import fallbackGames from '../../config/games.json';
import { TierChalice } from '@/components/ui/TierChalice';
import { findBenchmark } from '@/data/iracingBenchmarks';
import { getLapTimeTier } from '@/utils/scoreCalculation';


const GAMES_PER_PAGE = 6;

const DEFAULT_GLOBAL_CONFIG = {
  voice: { enabled: true, apiKey: '', voiceId: 'adam' },
  intelligence: { apiUrl: 'http://localhost:1234/v1', defaultModel: 'liquid/lfm2.5-1.2b', persona: 'Adrian Newey' },
  auth: { iracingClientId: '', steamId: '' },
  driver: { preferredName: 'Driver', gender: 'neutral', coachingMode: 'targeted' },
  games: {
    iracing: { port: 0 },
    pmr: { port: 7576 },
    acc: { port: 9000 },
    acevo: { port: 9001 }
  }
};

const DEFAULT_GAME_CONFIG = {
  adapter: {
    type: "shared-memory",
    pollingRateHz: 60,
    rawPassthrough: false,
    replayDetection: true
  },
  intelligence: {
    enableSessionEngine: true,
    lapScoringThresholds: { braking: 75, rotation: 70, exit: 80 }
  },
  ipc: {
    channelPrefix: "sim",
    broadcastIntervalMs: 33
  }
};
export default function Launcher() {
  const navigate = useNavigate();
  const [hoveredGame, setHoveredGame] = useState(null);
  const [sessionHistory, setSessionHistory] = useState({});
  const sessionHistoryRef = useRef(sessionHistory);
  const [games, setGames] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(0);
  const [launchingGameId, setLaunchingGameId] = useState(null);
  const [simStatus, setSimStatus] = useState([]);
  const [availableModels, setAvailableModels] = useState([]);

  // State for History Modal
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [historySessions, setHistorySessions] = useState([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);

  // State for Config Modal
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [selectedGame, setSelectedGame] = useState(null);
  const [config, setConfig] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  // State for Global Settings Modal
  const [isGlobalSettingsOpen, setIsGlobalSettingsOpen] = useState(false);
  const [globalConfig, setGlobalConfig] = useState(null);
  const [isGlobalSaving, setIsGlobalSaving] = useState(false);

  // State for Onboarding Wizard
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [isTestingVoice, setIsTestingVoice] = useState(false);

  // TTS Engine state
  const [ttsEngine, setTtsEngine] = useState(() => getActiveEngine());
  const [piperStatus, setPiperStatus] = useState({ installed: false, ready: false });
  const [isInstallingPiper, setIsInstallingPiper] = useState(false);
  const [browserVoices, setBrowserVoices] = useState([]);

  // Fetch current user for score lookup - MUST be declared before queries that use it
  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => apiClient.auth.me(),
  });

  // Fetch global Switchboard stats from MongoDB (streak, drive time, total laps)
  const { data: switchboardStats } = useQuery({
    queryKey: ['switchboardStats', user?.steam_id],
    queryFn: async () => {
      if (!window.electronAPI?.stats?.getSwitchboardStats) {
        return { streak: 0, driveTime: '0H 0M', totalLaps: 0, activeSims: 0 };
      }
      const result = await window.electronAPI.stats.getSwitchboardStats(user?.steam_id);
      return result.success ? result.data : { streak: 0, driveTime: '0H 0M', totalLaps: 0, activeSims: 0 };
    },
    enabled: !!user?.steam_id, // Only fetch when user is loaded
    refetchInterval: 30000, // Refresh every 30 seconds
    staleTime: 10000, // Consider data fresh for 10 seconds
  });

  // Merge switchboard stats with legacy fallback
  const iracingStats = React.useMemo(() => {
    return {
      streak: switchboardStats?.streak || 0,
      driveTime: switchboardStats?.driveTime || '0H 0M',
      totalLaps: switchboardStats?.totalLaps || 0,
      activeSims: switchboardStats?.activeSims || 0,
      accuracy: '94%' // Cathedral baseline accuracy
    };
  }, [switchboardStats]);

  // Fetch available models from LM Studio API
  useEffect(() => {
    async function fetchModels() {
      // Allow disabling the model probe if you already know the model
      const skipProbe = (globalConfig?.intelligence?.skipModelProbe === true)
        || (typeof process !== 'undefined' && process?.env?.LMSTUDIO_SKIP_MODEL_PROBE === '1');
      if (skipProbe) {
        setAvailableModels([]);
        return;
      }

      // Prefer native LM Studio API (auth required). Default to tailscale host.
      const baseUrl = (globalConfig?.intelligence?.apiUrl || 'http://100.83.18.29:1234/api/v1').replace(/\/$/, '');
      if (!baseUrl) return;

      const apiKey = globalConfig?.intelligence?.apiKey || (typeof process !== 'undefined' ? process?.env?.LMSTUDIO_API_KEY : '');
      const url = `${baseUrl}/models`;

      try {
        const response = await fetch(url, {
          headers: {
            'Content-Type': 'application/json',
            ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {})
          }
        });
        if (response.ok) {
          const data = await response.json();
          // Support both array and object response shapes
          if (Array.isArray(data)) {
            setAvailableModels(data);
          } else if (Array.isArray(data.models)) {
            setAvailableModels(data.models);
          } else {
            setAvailableModels([]);
          }
        } else {
          setAvailableModels([]);
        }
      } catch (_err) {
        setAvailableModels([]);
      }
    }
    fetchModels();
  }, [globalConfig?.intelligence?.apiUrl, globalConfig?.intelligence?.apiKey]);

  // Fetch per-game scores from MongoDB via IPC
  const { data: gameScoresRaw = {} } = useQuery({
    queryKey: ['driverScores', user?.steam_id],
    queryFn: async () => {
      if (!window.electronAPI?.scores?.getPerGame) return {};
      const result = await window.electronAPI.scores.getPerGame(user.steam_id);
      return result.success ? result.data : {};
    },
    enabled: !!user?.steam_id,
    refetchInterval: 60000, // Refresh every minute
  });

  // Calculate collective score from per-game scores
  const collectiveData = React.useMemo(() => {
    const gameScores = {};
    let totalLapsAcrossGames = 0;
    let totalDriveTimeAcrossGames = 0;

    // Dynamically map scores for all games found in registry
    games.forEach(game => {
      const gameData = (gameScoresRaw || {})[game.id];
      if (gameData && typeof gameData === 'object') {
        // New format: { score, totalLaps, sessionCount, totalDriveTime }
        gameScores[game.id] = gameData.score || 0;
        totalLapsAcrossGames += gameData.totalLaps || 0;
        totalDriveTimeAcrossGames += gameData.totalDriveTime || 0;
      } else {
        // Legacy format: just a number
        gameScores[game.id] = gameData || 0;
      }
    });

    const scores = Object.values(gameScores).filter(s => typeof s === 'number' && s > 0);
    const totalScore = scores.reduce((a, b) => a + b, 0);

    return { totalScore, gameScores, totalLapsAcrossGames, totalDriveTimeAcrossGames };
  }, [gameScoresRaw, games]);

  // Helper to get score for a specific game
  const getGameScore = (gameId) => {
    const gameData = (gameScoresRaw || {})[gameId];
    if (gameData && typeof gameData === 'object') {
      return gameData.score || 0;
    }
    return collectiveData.gameScores[gameId?.toLowerCase()] || 0;
  };

  const fetchGlobalHistory = useCallback(async (gamesList, specificGameId = null) => {
    if (window.electronAPI?.invoke) {
      const history = { ...sessionHistoryRef.current }; // Start with current history
      const gamesToFetch = specificGameId
        ? gamesList.filter(game => game.id === specificGameId)
        : gamesList;

      for (const game of gamesToFetch) {
        try {
          const result = await window.electronAPI.invoke('session:history:last', { gameId: game.id });
          if (result.success) {
            history[game.id] = result.lastSession;
          }
        } catch (e) {
          console.warn(`Failed to fetch history for ${game.id}:`, e);
        }
      }
      sessionHistoryRef.current = history; // Update ref
      setSessionHistory(history);
    }
  }, []); // Remove sessionHistory from deps

  const fetchGameRegistry = useCallback(async () => {
    if (window.electronAPI?.invoke) {
      try {
        const registry = await window.electronAPI.invoke('app:getGameRegistry');
        setGames(registry);
        // Once we have games, fetch their history
        fetchGlobalHistory(registry);
      } catch (err) {
        console.error('Failed to fetch game registry:', err);
        setGames(fallbackGames);
      } finally {
        setIsLoading(false);
      }
    } else {
      console.log('[Launcher] Browser Mode: Loading local games registry fallback.');
      setGames(fallbackGames);
      setIsLoading(false);
    }
  }, [fetchGlobalHistory]);

  // Fetch current game registry on mount
  useEffect(() => {
    fetchGameRegistry();
    loadInitialGlobalConfig(); // Check for onboarding

    // Listen for dynamic registry updates (status changes, etc.)
    if (window.electronAPI?.on) {
      const cleanup = window.electronAPI.on('registry:update', () => {
        fetchGameRegistry();
      });

      // Integration: Cathedral Status Listeners
      if (window.electronAPI?.launcher?.onSimStatus) {
        const unsubscribeStatus = window.electronAPI.launcher.onSimStatus((payload) => {
          setSimStatus(prev => {
            const idx = prev.findIndex(s => s.sim === payload.simId);
            if (idx >= 0) {
              const copy = [...prev];
              copy[idx] = { ...copy[idx], ...payload };
              return copy;
            }
            return [...prev, { sim: payload.simId, ...payload }];
          });
        });

        return () => {
          cleanup();
          unsubscribeStatus();
        };
      }

      return cleanup;
    }
  }, [fetchGameRegistry]);

  // Listen for lap completion events to update session history
  useEffect(() => {
    if (!window.electronAPI?.liveTelemetry?.onLapComplete || games.length === 0) return;

    const lapCompleteCleanup = [];
    games.forEach(game => {
      const unsub = window.electronAPI.liveTelemetry.onLapComplete(game.id, () => {
        // Refresh history for this specific game
        fetchGlobalHistory(games, game.id);
      });
      lapCompleteCleanup.push(unsub);
    });

    return () => {
      lapCompleteCleanup.forEach(unsub => unsub());
    };
  }, [games, fetchGlobalHistory]);

  // Refresh session history when window regains focus (returning from game)
  useEffect(() => {
    if (games.length === 0) return;

    const handleFocus = () => {
      console.log('[Launcher] Window focused - refreshing session history');
      fetchGlobalHistory(games);
    };

    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [games, fetchGlobalHistory]);

  // Initial fetch for Status
  useEffect(() => {
    if (window.electronAPI?.launcher?.getSimStatus) {
      window.electronAPI.launcher.getSimStatus()
        .then(setSimStatus)
        .catch(err => console.error('⚠️ getSimStatus failed', err));
    }
  }, []);

  const loadInitialGlobalConfig = async () => {
    if (window.electronAPI?.invoke) {
      try {
        const result = await window.electronAPI.invoke('app:getGlobalConfig');
        if (result.success) {
          setGlobalConfig(result.config);

          // Trigger onboarding if intelligence is not set up
          if (!result.config.intelligence?.defaultModel) {
            console.log('[Launcher] AI not configured, triggering onboarding flow.');
            setIsOnboardingOpen(true);
          }
        }
      } catch (err) {
        console.error('Failed to load initial global config:', err);
        setGlobalConfig(DEFAULT_GLOBAL_CONFIG);
      }
    } else {
      console.log('[Launcher] Browser Mode: Checking localStorage for global config.');
      const saved = localStorage.getItem('ddre_global_config');
      if (saved) {
        setGlobalConfig(JSON.parse(saved));
      } else {
        setGlobalConfig(DEFAULT_GLOBAL_CONFIG);
      }
    }
  };

  const handleLaunch = async (game) => {
    console.log(`[Launcher] Selective Launch: ${game.name}`);
    setLaunchingGameId(game.id);
    if (window.electronAPI?.invoke) {
      try {
        await window.electronAPI.invoke('app:launchGame', { gameId: game.id, entry: game.entry });
        // Give it a tiny beat for the process to actually spawn before navigating
        setTimeout(() => {
          navigate(`/Sovereign/${game.id}`);
          setLaunchingGameId(null);
        }, 800);
      } catch (err) {
        console.error('Launch failed:', err);
        setLaunchingGameId(null);
      }
    } else {
      navigate(`/Sovereign/${game.id}`);
      setLaunchingGameId(null);
    }
  };

  const openConfig = async (game) => {
    setSelectedGame(game);
    setIsConfigOpen(true);
    if (window.electronAPI?.invoke) {
      const currentConfig = await window.electronAPI.invoke('app:getGameConfig', game.id);
      if (!currentConfig.error) {
        setConfig(currentConfig);
      }
    } else {
      console.log(`[Launcher] Browser Mode: Checking localStorage for ${game.id} config.`);
      const saved = localStorage.getItem(`ddre_game_config_${game.id}`);
      if (saved) {
        setConfig(JSON.parse(saved));
      } else {
        setConfig({ ...DEFAULT_GAME_CONFIG, ipc: { ...DEFAULT_GAME_CONFIG.ipc, channelPrefix: game.id } });
      }
    }
  };

  const saveConfig = async () => {
    if (!selectedGame || !config) return;
    setIsSaving(true);
    if (window.electronAPI?.invoke) {
      try {
        await window.electronAPI.invoke('app:saveGameConfig', { gameId: selectedGame.id, config });
        setIsConfigOpen(false);
      } catch (err) {
        console.error('Save failed:', err);
      } finally {
        setIsSaving(false);
      }
    } else {
      console.log(`[Launcher] Browser Mode: Saving ${selectedGame.id} config to localStorage.`);
      localStorage.setItem(`ddre_game_config_${selectedGame.id}`, JSON.stringify(config));
      setIsConfigOpen(false);
      setIsSaving(false);
    }
  };

  const openHistory = async (game) => {
    setSelectedGame(game);
    setIsHistoryOpen(true);
    setIsHistoryLoading(true);
    if (window.electronAPI?.invoke) {
      try {
        const result = await window.electronAPI.invoke('session:history:all', { gameId: game.id });
        if (result.success) {
          setHistorySessions(result.sessions);
        }
      } catch (err) {
        console.error('Failed to fetch history:', err);
      } finally {
        setIsHistoryLoading(false);
      }
    }
  };

  const handleOnboardingComplete = async (modelId) => {
    setIsOnboardingOpen(false);
    if (globalConfig) {
      const updatedConfig = {
        ...globalConfig,
        intelligence: {
          ...globalConfig.intelligence,
          defaultModel: modelId
        }
      };
      setGlobalConfig(updatedConfig);
      try {
        await window.electronAPI.invoke('app:saveGlobalConfig', updatedConfig);
        console.log('[Launcher] Onboarding complete. AI model set to:', modelId);
      } catch (err) {
        console.error('Failed to save config after onboarding:', err);
      }
    }
  };

  const saveGlobalConfig = async () => {
    if (!globalConfig) return;
    setIsGlobalSaving(true);
    if (window.electronAPI?.invoke) {
      try {
        await window.electronAPI.invoke('app:saveGlobalConfig', globalConfig);
        setIsGlobalSettingsOpen(false);
      } catch (err) {
        console.error('Save global config failed:', err);
      } finally {
        setIsGlobalSaving(false);
      }
    } else {
      console.log('[Launcher] Browser Mode: Saving global config to localStorage.');
      localStorage.setItem('ddre_global_config', JSON.stringify(globalConfig));
      setIsGlobalSettingsOpen(false);
      setIsGlobalSaving(false);
    }
  };

  // Load Piper status and browser voices when settings open
  useEffect(() => {
    if (isGlobalSettingsOpen) {
      getPiperStatus().then(setPiperStatus).catch(() => {});
      // Browser voices may load async
      const loadVoices = () => setBrowserVoices(getBrowserVoices());
      loadVoices();
      if ('speechSynthesis' in window) {
        window.speechSynthesis.onvoiceschanged = loadVoices;
      }
    }
  }, [isGlobalSettingsOpen]);

  const handleEngineChange = (engine) => {
    setTtsEngine(engine);
    setActiveEngine(engine);
  };

  const handleInstallPiper = async () => {
    setIsInstallingPiper(true);
    try {
      await installPiper();
      const status = await getPiperStatus();
      setPiperStatus(status);
      toast.success('Piper TTS installed successfully');
    } catch (err) {
      toast.error(`Piper install failed: ${err.message}`);
    } finally {
      setIsInstallingPiper(false);
    }
  };

  const testVoice = async () => {
    const testPhrase = "Radio check. Engineer on comms.";
    try {
      setIsTestingVoice(true);

      if (ttsEngine === TTS_ENGINES.ELEVENLABS) {
        if (!globalConfig?.voice?.apiKey) {
          toast.error('ElevenLabs API Key is required');
          return;
        }
        const audioBlob = await synthesizeWithElevenLabs(testPhrase, globalConfig.voice.voiceId, { apiKey: globalConfig.voice.apiKey });
        const audioUrl = URL.createObjectURL(audioBlob);
        const audio = new Audio(audioUrl);
        const outputDevice = localStorage.getItem('audio_output_device');
        if (outputDevice && outputDevice !== 'default' && typeof audio.setSinkId === 'function') {
          try { await audio.setSinkId(outputDevice); } catch (e) {}
        }
        await audio.play();
        toast.success('ElevenLabs voice test passed');
      } else if (ttsEngine === TTS_ENGINES.PIPER) {
        await ttsSpeak(testPhrase, { engine: TTS_ENGINES.PIPER });
        toast.success('Piper voice test passed');
      } else {
        await synthesizeWithBrowser(testPhrase);
        toast.success('Browser voice test passed');
      }
    } catch (err) {
      console.error('Voice test failed:', err);
      toast.error(`Test failed: ${err.message}`);
    } finally {
      setIsTestingVoice(false);
    }
  };


  return (
    <div className="min-h-screen bg-[#070708] text-white selection:bg-cyan-500/30 overflow-hidden relative">
      {/* Cinematic Background Overlay */}
      <div className="fixed inset-0 pointer-events-none opacity-20">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-zinc-950 to-zinc-950"></div>
        {hoveredGame && (
          <img
            src={hoveredGame.background}
            alt="bg"
            className="w-full h-full object-cover animate-fade-in transition-all duration-700"
          />
        )}
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-6 py-10">
        <GlobalStatsHeader
          onSettingsClick={() => setIsGlobalSettingsOpen(true)}
          navigate={navigate}
          stats={iracingStats}
          collectiveData={collectiveData}
          games={games}
        />

        {/* Game Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-[340px] bg-white/5/50 rounded-2xl border border-white/10/50" />
            ))}
          </div>
        ) : (
          <div className="space-y-10">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-1000">
              {games.slice(currentPage * GAMES_PER_PAGE, (currentPage + 1) * GAMES_PER_PAGE).map((game) => (
                <GameCard
                  key={game.id}
                  game={game}
                  gameScore={getGameScore(game.id)}
                  lastSession={sessionHistory[game.id]}
                  statusData={simStatus.find(s => s.sim.toLowerCase() === game.id.toLowerCase())}
                  onMouseEnter={() => setHoveredGame(game)}
                  onMouseLeave={() => setHoveredGame(null)}
                  onPlay={() => handleLaunch(game)}
                  onConfig={() => openConfig(game)}
                  onHistory={() => openHistory(game)}
                  isLaunching={launchingGameId === game.id}
                />
              ))}
            </div>

            {/* Pagination Controls */}
            {games.length > GAMES_PER_PAGE && (
              <div className="flex items-center justify-center gap-12 pb-10">
                <div
                  className={`flex items-center gap-4 group cursor-pointer transition-all duration-300 ${currentPage === 0 ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
                  onClick={() => setCurrentPage(prev => Math.max(0, prev - 1))}
                >
                  <Button
                    variant="ghost"
                    size="icon"
                    className="w-12 h-12 rounded-full border border-white/10 bg-white/5 backdrop-blur-md group-hover:border-cyan-500/50 group-hover:bg-cyan-500/10 group-hover:shadow-[0_0_20px_rgba(34,211,238,0.2)] text-white transition-all outline-none"
                  >
                    <ChevronLeft className="w-6 h-6" />
                  </Button>
                  <span className="text-[10px] font-black uppercase tracking-[0.3em] text-white/40 group-hover:text-cyan-400 transition-colors italic">PREVIOUS</span>
                </div>

                <div className="flex gap-2">
                  {Array.from({ length: Math.ceil(games.length / GAMES_PER_PAGE) }).map((_, i) => (
                    <div
                      key={i}
                      className={`h-1 rounded-full transition-all duration-500 ${currentPage === i ? 'w-8 bg-cyan-500 shadow-[0_0_10px_rgba(34,211,238,0.5)]' : 'w-2 bg-white/20'
                        }`}
                    />
                  ))}
                </div>

                <div
                  className={`flex items-center gap-4 group cursor-pointer transition-all duration-300 ${(currentPage + 1) * GAMES_PER_PAGE >= games.length ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
                  onClick={() => setCurrentPage(prev => prev + 1)}
                >
                  <span className="text-[10px] font-black uppercase tracking-[0.3em] text-white/40 group-hover:text-cyan-400 transition-colors italic">NEXT</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="w-12 h-12 rounded-full border border-white/10 bg-white/5 backdrop-blur-md group-hover:border-cyan-500/50 group-hover:bg-cyan-500/10 group-hover:shadow-[0_0_20px_rgba(34,211,238,0.2)] text-white transition-all outline-none"
                  >
                    <ChevronRight className="w-6 h-6" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Config Modal */}
      <Dialog open={isConfigOpen} onOpenChange={setIsConfigOpen}>
        <DialogContent className="max-w-2xl bg-black border-white/10 text-white p-0 overflow-hidden shadow-2xl">
          {selectedGame && config && (
            <>
              <DialogHeader className="p-6 border-b border-white/5 bg-white/5/30">
                <div className="flex items-center gap-4">
                  <img src={selectedGame.logo} alt="logo" className="h-8 w-auto object-contain" />
                  <div>
                    <DialogTitle className="text-xl font-black uppercase tracking-tight">
                      Control Panel / <span className="text-cyan-400">{selectedGame.name}</span>
                    </DialogTitle>
                    <DialogDescription className="text-white/60 font-medium">Configure sim-specific intelligence & connection layers</DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              <Tabs defaultValue="adapter" className="w-full">
                <TabsList className="w-full justify-start rounded-none bg-white/5/50 border-b border-white/5 h-12 p-0">
                  <TabsTrigger value="adapter" className="rounded-none h-12 px-6 data-[state=active]:bg-white/5 data-[state=active]:text-cyan-400 border-r border-white/5">
                    <Wifi className="w-4 h-4 mr-2" /> Adapter
                  </TabsTrigger>
                  <TabsTrigger value="intelligence" className="rounded-none h-12 px-6 data-[state=active]:bg-white/5 data-[state=active]:text-cyan-400 border-r border-white/5">
                    <Cpu className="w-4 h-4 mr-2" /> Intelligence
                  </TabsTrigger>
                  <TabsTrigger value="ipc" className="rounded-none h-12 px-6 data-[state=active]:bg-white/5 data-[state=active]:text-cyan-400 border-r border-white/5">
                    <History className="w-4 h-4 mr-2" /> IPC Routing
                  </TabsTrigger>
                  <TabsTrigger value="diagnostics" className="rounded-none h-12 px-6 data-[state=active]:bg-white/5 data-[state=active]:text-cyan-400">
                    <Activity className="w-4 h-4 mr-2" /> Diagnostics
                  </TabsTrigger>
                </TabsList>

                <div className="p-6 max-h-[400px] overflow-y-auto">
                  <TabsContent value="adapter" className="mt-0 space-y-6">
                    <div className="grid grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <Label className="text-xs font-black text-white/60 uppercase">Input Architecture</Label>
                        <Input
                          value={config.adapter.type}
                          disabled
                          className="bg-white/5 border-white/10 text-white/70 font-mono"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs font-black text-white/60 uppercase">Polling Rate (Hz)</Label>
                        <Input
                          type="number"
                          value={config.adapter.pollingRateHz}
                          onChange={(e) => setConfig({ ...config, adapter: { ...config.adapter, pollingRateHz: parseInt(e.target.value) } })}
                          className="bg-white/5 border-white/10 font-mono"
                        />
                      </div>
                    </div>

                    {config.adapter.type === 'udp-multicast' && (
                      <div className="grid grid-cols-2 gap-6 pt-2">
                        <div className="space-y-2">
                          <Label className="text-xs font-black text-white/60 uppercase">Port</Label>
                          <Input
                            type="number"
                            value={config.adapter.port}
                            onChange={(e) => setConfig({ ...config, adapter: { ...config.adapter, port: parseInt(e.target.value) } })}
                            className="bg-white/5 border-white/10 font-mono"
                          />
                        </div>
                      </div>
                    )}

                    <div className="space-y-4 pt-4 border-t border-white/5">
                      <div className="flex items-center justify-between">
                        <div className="space-y-0.5">
                          <Label className="text-sm font-bold">Raw Passthrough</Label>
                          <p className="text-[10px] text-white/60 uppercase tracking-wider">Fastest path, skips analyzer</p>
                        </div>
                        <Switch
                          checked={config.adapter.rawPassthrough}
                          onCheckedChange={(val) => setConfig({ ...config, adapter: { ...config.adapter, rawPassthrough: val } })}
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="space-y-0.5">
                          <Label className="text-sm font-bold">Replay Detection</Label>
                          <p className="text-[10px] text-white/60 uppercase tracking-wider">Inhibits skill scoring on replays</p>
                        </div>
                        <Switch
                          checked={config.adapter.replayDetection}
                          onCheckedChange={(val) => setConfig({ ...config, adapter: { ...config.adapter, replayDetection: val } })}
                        />
                      </div>
                    </div>
                  </TabsContent>

                  <TabsContent value="intelligence" className="mt-0 space-y-6">
                    <div className="flex items-center justify-between p-4 bg-cyan-500/5 rounded-lg border border-cyan-500/10 mb-6">
                      <div className="flex items-center gap-3">
                        <Zap className="w-5 h-5 text-cyan-400" />
                        <div>
                          <p className="text-sm font-black uppercase italic">Neural Core Active</p>
                          <p className="text-[10px] text-white/60 uppercase font-medium">Session Engine & DNA Scoring engaged</p>
                        </div>
                      </div>
                      <Switch
                        checked={config.intelligence.enableSessionEngine}
                        onCheckedChange={(val) => setConfig({ ...config, intelligence: { ...config.intelligence, enableSessionEngine: val } })}
                      />
                    </div>

                    <div className="space-y-4">
                      <Label className="text-xs font-black text-white/60 uppercase">Lap Scoring Thresholds (%)</Label>
                      <div className="grid grid-cols-3 gap-4">
                        {Object.entries(config.intelligence.lapScoringThresholds).map(([key, val]) => (
                          <div key={key} className="space-y-2">
                            <Label className="text-[10px] font-bold text-white/40 uppercase tracking-tighter">{key}</Label>
                            <Input
                              type="number"
                              value={val}
                              onChange={(e) => setConfig({
                                ...config,
                                intelligence: {
                                  ...config.intelligence,
                                  lapScoringThresholds: {
                                    ...config.intelligence.lapScoringThresholds,
                                    [key]: parseInt(e.target.value)
                                  }
                                }
                              })}
                              className="bg-white/5 border-white/10 text-xs text-center font-mono"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  </TabsContent>

                  <TabsContent value="ipc" className="mt-0 space-y-6">
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label className="text-xs font-black text-white/60 uppercase">Channel Prefix</Label>
                        <Input
                          value={config.ipc.channelPrefix}
                          onChange={(e) => setConfig({ ...config, ipc: { ...config.ipc, channelPrefix: e.target.value } })}
                          className="bg-white/5 border-white/10 font-mono"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs font-black text-white/60 uppercase">Broadcast Interval (ms)</Label>
                        <Input
                          type="number"
                          value={config.ipc.broadcastIntervalMs}
                          onChange={(e) => setConfig({ ...config, ipc: { ...config.ipc, broadcastIntervalMs: parseInt(e.target.value) } })}
                          className="bg-white/5 border-white/10 font-mono"
                        />
                      </div>
                      <div className="flex items-center justify-between pt-4">
                        <Label className="text-sm font-bold">Debug Logging</Label>
                        <Switch
                          checked={config.ipc.debugLogging}
                          onCheckedChange={(val) => setConfig({ ...config, ipc: { ...config.ipc, debugLogging: val } })}
                        />
                      </div>
                    </div>
                  </TabsContent>

                  <TabsContent value="diagnostics" className="mt-0">
                    <div className="bg-white/5/50 rounded-xl border border-white/10 p-8 text-center">
                      <Monitor className="w-12 h-12 text-white/20 mx-auto mb-4" />
                      <h3 className="text-lg font-black uppercase tracking-tighter mb-2">Live Diagnostics</h3>
                      <p className="text-sm text-white/60 max-w-xs mx-auto mb-6">
                        Connection health and real-time packet inspection is available while the simulator process is active.
                      </p>
                      <div className="inline-flex items-center gap-2 px-4 py-2 bg-black rounded-full border border-white/10">
                        <div className="w-2 h-2 rounded-full bg-white/10 animate-pulse"></div>
                        <span className="text-[10px] font-black text-white/40 uppercase tracking-widest">Awaiting Sim Data</span>
                      </div>
                    </div>
                  </TabsContent>
                </div>

                <DialogFooter className="p-6 bg-white/5/10 border-t border-white/5 gap-3">
                  <Button variant="ghost" className="text-white/60 hover:text-white" onClick={() => setIsConfigOpen(false)}>
                    CANCEL
                  </Button>
                  <Button className="bg-cyan-500 hover:bg-cyan-400 text-zinc-950 font-black" onClick={saveConfig} disabled={isSaving}>
                    {isSaving ? 'SAVING...' : (
                      <>
                        <Save className="w-4 h-4 mr-2" /> SAVE CONTROL PLAN
                      </>
                    )}
                  </Button>
                </DialogFooter>
              </Tabs>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* History Modal */}
      <Dialog open={isHistoryOpen} onOpenChange={setIsHistoryOpen}>
        <DialogContent className="max-w-4xl bg-black border-white/10 text-white p-0 overflow-hidden shadow-2xl flex flex-col h-[80vh]">
          {selectedGame && (
            <>
              <DialogHeader className="p-8 border-b border-white/5 bg-white/5/30">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-6">
                    <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 p-3 flex items-center justify-center shadow-inner">
                      <img src={selectedGame.logo} alt="logo" className="w-full h-full object-contain" />
                    </div>
                    <div>
                      <DialogTitle className="text-2xl font-black uppercase tracking-tight">
                        Intelligence Archive / <span className="text-cyan-400">{selectedGame.name}</span>
                      </DialogTitle>
                      <DialogDescription className="text-white/60 font-medium uppercase text-[10px] tracking-[0.2em] mt-1">
                        Chronological history of telemetry heartbeats and DNA scoring
                      </DialogDescription>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] font-black text-white/40 uppercase tracking-widest mb-1">Total Records</div>
                    <div className="text-xl font-mono font-bold text-white">{historySessions.length}</div>
                  </div>
                </div>
              </DialogHeader>

              <div className="flex-1 overflow-y-auto p-8 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-cyan-500/5 via-transparent to-transparent">
                {isHistoryLoading ? (
                  <div className="space-y-4">
                    {[1, 2, 3, 4].map(i => (
                      <div key={i} className="h-24 bg-white/5/50 rounded-xl border border-white/10/50 animate-pulse" />
                    ))}
                  </div>
                ) : historySessions.length > 0 ? (
                  <div className="space-y-4">
                    {historySessions.map((session, idx) => (
                      <div key={session.id || idx} className="group/item relative overflow-hidden bg-white/5/40 border border-white/10/50 rounded-xl p-5 hover:border-cyan-500/30 transition-all hover:translate-x-1">
                        <div className="absolute top-0 left-0 w-1 h-full bg-cyan-500/20 group-hover/item:bg-cyan-500 transition-colors"></div>

                        <div className="grid grid-cols-12 gap-6 items-center">
                          <div className="col-span-2">
                            <div className="text-[10px] font-black text-white/40 uppercase mb-1">{session.date}</div>
                            <div className="text-sm font-mono text-white/70">{session.time}</div>
                          </div>
                          <div className="col-span-5">
                            <div className="text-[10px] font-black text-white/40 uppercase mb-1">Track & Environment</div>
                            <div className="text-sm font-bold text-white truncate">{session.track}</div>
                            <div className="text-[10px] text-white/60 mt-0.5 truncate uppercase tracking-tighter">{session.car}</div>
                          </div>
                          <div className="col-span-2">
                            <div className="text-[10px] font-black text-white/40 uppercase mb-1">Best Lap</div>
                            <div className="text-sm font-mono font-bold text-white">{session.bestLap}</div>
                          </div>
                          <div className="col-span-1">
                            <div className="text-[10px] font-black text-white/40 uppercase mb-1">Laps</div>
                            <div className="text-sm font-mono font-bold text-white">{session.laps}</div>
                          </div>
                          <div className="col-span-2 text-right">
                            <div className="text-[10px] font-black text-white/40 uppercase mb-1">DNA Score</div>
                            <div className="text-xl font-mono font-black text-cyan-400">{session.score}%</div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="h-64 flex flex-col items-center justify-center text-center opacity-40">
                    <BarChart3 className="w-12 h-12 text-white/20 mb-4" />
                    <h3 className="text-lg font-black uppercase mb-1 text-white/60">No Intelligence Data</h3>
                    <p className="text-xs text-white/40 uppercase tracking-widest font-medium">Launch a session to begin tracking performance DNA</p>
                  </div>
                )}
              </div>

              <DialogFooter className="p-6 border-t border-white/5 bg-black">
                <Button className="bg-white/5 hover:bg-white/10 text-white border border-white/10 h-11 px-8 font-black uppercase tracking-tighter" onClick={() => setIsHistoryOpen(false)}>
                  CLOSE ARCHIVE
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Global Cathedral Settings Modal */}
      <Dialog open={isGlobalSettingsOpen} onOpenChange={setIsGlobalSettingsOpen}>
        <DialogContent className="max-w-3xl bg-black border-white/10 text-white p-0 overflow-hidden shadow-2xl">
          <DialogHeader className="p-6 border-b border-white/5 bg-white/5/30">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-cyan-500/10 border border-cyan-500/20 rounded-xl">
                <Settings className="w-6 h-6 text-cyan-400" />
              </div>
              <div>
                <DialogTitle className="text-xl font-black uppercase tracking-tight">
                  Cathedral <span className="text-cyan-400">Settings</span>
                </DialogTitle>
                <DialogDescription className="text-white/60 font-medium">
                  Global configuration for AI, Voice, and Simulator connections
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {!globalConfig ? (
            <div className="p-12 text-center">
              <Settings className="w-12 h-12 text-white/30 mx-auto mb-4 animate-pulse" />
              <p className="text-white/60 text-sm">Loading configuration...</p>
              <p className="text-white/40 text-xs mt-2">If this persists, restart the application.</p>
            </div>
          ) : (
            <Tabs defaultValue="voice" className="w-full">
              <TabsList className="w-full justify-start rounded-none bg-white/5/50 border-b border-white/5 h-12 p-0 overflow-x-auto scrollbar-hide">
                <TabsTrigger value="voice" className="rounded-none h-12 px-6 data-[state=active]:bg-white/5 data-[state=active]:text-cyan-400 border-r border-white/5">
                  <Volume2 className="w-4 h-4 mr-2" /> Voice
                </TabsTrigger>
                <TabsTrigger value="intelligence" className="rounded-none h-12 px-6 data-[state=active]:bg-white/5 data-[state=active]:text-cyan-400 border-r border-white/5">
                  <Brain className="w-4 h-4 mr-2" /> Intelligence
                </TabsTrigger>
                <TabsTrigger value="auth" className="rounded-none h-12 px-6 data-[state=active]:bg-white/5 data-[state=active]:text-cyan-400 border-r border-white/5">
                  <ShieldCheck className="w-4 h-4 mr-2" /> Authentication
                </TabsTrigger>
                <TabsTrigger value="driver" className="rounded-none h-12 px-6 data-[state=active]:bg-white/5 data-[state=active]:text-cyan-400 border-r border-white/5">
                  <UserCircle className="w-4 h-4 mr-2" /> Driver Identity
                </TabsTrigger>
                <TabsTrigger value="games" className="rounded-none h-12 px-6 data-[state=active]:bg-white/5 data-[state=active]:text-cyan-400">
                  <Network className="w-4 h-4 mr-2" /> Game Ports
                </TabsTrigger>
              </TabsList>

              <div className="p-6 max-h-[500px] overflow-y-auto">
                {/* Voice Tab */}
                <TabsContent value="voice" className="mt-0 space-y-5">
                  {/* Audio Device Selection — compact, no card wrapper */}
                  <AudioDeviceSettings compact />

                  {/* TTS Engine Selector */}
                  <div className="pt-4 border-t border-white/10 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Volume2 className="w-5 h-5 text-cyan-400" />
                        <div>
                          <p className="text-sm font-black uppercase">Voice Engine</p>
                          <p className="text-[10px] text-white/60 uppercase font-medium">Pit Chief voice synthesis</p>
                        </div>
                      </div>
                      <Switch
                        checked={globalConfig.voice.enabled}
                        onCheckedChange={(val) => setGlobalConfig({ ...globalConfig, voice: { ...globalConfig.voice, enabled: val } })}
                      />
                    </div>

                    {/* Engine Selection */}
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'elevenlabs', label: 'ElevenLabs', sub: 'Premium', color: 'cyan' },
                        { id: 'piper', label: 'Piper', sub: 'Free / Local', color: 'green' },
                        { id: 'browser', label: 'Browser', sub: 'Built-in', color: 'amber' },
                      ].map((eng) => (
                        <button
                          key={eng.id}
                          onClick={() => handleEngineChange(eng.id)}
                          className={`p-3 rounded-lg border text-center transition-all ${
                            ttsEngine === eng.id
                              ? `border-${eng.color}-500/50 bg-${eng.color}-500/10 ring-1 ring-${eng.color}-500/30`
                              : 'border-white/10 bg-white/5 hover:border-white/20'
                          }`}
                        >
                          <p className={`text-xs font-black uppercase ${ttsEngine === eng.id ? `text-${eng.color}-400` : 'text-white'}`}>
                            {eng.label}
                          </p>
                          <p className="text-[9px] text-white/50 uppercase">{eng.sub}</p>
                        </button>
                      ))}
                    </div>

                    {/* ElevenLabs Config (shown when selected) */}
                    {ttsEngine === 'elevenlabs' && (
                      <div className="space-y-3 p-3 bg-cyan-500/5 rounded-lg border border-cyan-500/10">
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <Label className="text-[10px] font-black text-white/60 uppercase">API Key</Label>
                            <Input
                              type="password"
                              value={globalConfig.voice.apiKey}
                              onChange={(e) => setGlobalConfig({ ...globalConfig, voice: { ...globalConfig.voice, apiKey: e.target.value } })}
                              placeholder="sk-xxxxxxxxxxxxxxxx"
                              className="bg-white/5 border-white/10 font-mono text-xs h-9"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-[10px] font-black text-white/60 uppercase">Voice ID</Label>
                            <Input
                              value={globalConfig.voice.voiceId}
                              onChange={(e) => setGlobalConfig({ ...globalConfig, voice: { ...globalConfig.voice, voiceId: e.target.value } })}
                              placeholder="pNInz6obpgDQGcFmaJgB"
                              className="bg-white/5 border-white/10 font-mono text-xs h-9"
                            />
                          </div>
                        </div>
                        <p className="text-[9px] text-white/40">Premium cloud voices. Requires ElevenLabs account.</p>
                      </div>
                    )}

                    {/* Piper Config (shown when selected) */}
                    {ttsEngine === 'piper' && (
                      <div className="space-y-3 p-3 bg-green-500/5 rounded-lg border border-green-500/10">
                        {piperStatus.ready ? (
                          <>
                            <div className="flex items-center gap-2">
                              <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                              <p className="text-xs text-green-400 font-black uppercase">Piper Ready</p>
                            </div>
                            <div className="space-y-1">
                              <Label className="text-[10px] font-black text-white/60 uppercase">Voice</Label>
                              <Select
                                value={localStorage.getItem('piper_voice') || 'ryan-medium'}
                                onValueChange={(val) => localStorage.setItem('piper_voice', val)}
                              >
                                <SelectTrigger className="bg-white/5 border-white/10 font-mono text-xs h-9">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-zinc-900 border-white/15 text-white">
                                  <SelectItem value="ryan-medium" className="text-xs">Ryan — Male, authoritative</SelectItem>
                                  <SelectItem value="lessac-medium" className="text-xs">Lessac — Neutral, clear</SelectItem>
                                  <SelectItem value="hfc-male-medium" className="text-xs">HFC Male — Calm, engineer</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          </>
                        ) : (
                          <div className="space-y-2">
                            <p className="text-xs text-white/60">Piper is a free, fast, local neural TTS engine. ~50MB download.</p>
                            <Button
                              className="w-full bg-green-600 text-white font-black hover:bg-green-500"
                              onClick={handleInstallPiper}
                              disabled={isInstallingPiper}
                            >
                              {isInstallingPiper ? (
                                <><RefreshCw className="w-4 h-4 mr-2 animate-spin" /> Installing Piper...</>
                              ) : (
                                <><Play className="w-4 h-4 mr-2" /> Install Piper TTS (Free)</>
                              )}
                            </Button>
                          </div>
                        )}
                        <p className="text-[9px] text-white/40">Fast local neural voices. No cloud. No cost. No API key.</p>
                      </div>
                    )}

                    {/* Browser Config (shown when selected) */}
                    {ttsEngine === 'browser' && (
                      <div className="space-y-3 p-3 bg-amber-500/5 rounded-lg border border-amber-500/10">
                        <div className="space-y-1">
                          <Label className="text-[10px] font-black text-white/60 uppercase">System Voice</Label>
                          <Select
                            value={localStorage.getItem('browser_voice') || ''}
                            onValueChange={(val) => localStorage.setItem('browser_voice', val)}
                          >
                            <SelectTrigger className="bg-white/5 border-white/10 font-mono text-xs h-9">
                              <SelectValue placeholder="Auto-select best English" />
                            </SelectTrigger>
                            <SelectContent className="bg-zinc-900 border-white/15 text-white max-h-48">
                              {browserVoices.map((v, i) => (
                                <SelectItem key={`${v.voiceURI}-${i}`} value={v.name} className="text-xs">
                                  {v.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <p className="text-[9px] text-white/40">Uses your OS built-in voices. Always available. Basic quality.</p>
                      </div>
                    )}

                    {/* Test Button — works for any engine */}
                    <Button
                      className="w-full bg-cyan-500 text-zinc-950 font-black text-sm h-11 hover:bg-cyan-400 shadow-lg shadow-cyan-500/20"
                      onClick={testVoice}
                      disabled={isTestingVoice}
                    >
                      {isTestingVoice ? <RefreshCw className="w-4 h-4 mr-2 animate-spin" /> : <Play className="w-4 h-4 mr-2" />}
                      {isTestingVoice ? 'Testing...' : `Test ${ttsEngine === 'elevenlabs' ? 'ElevenLabs' : ttsEngine === 'piper' ? 'Piper' : 'Browser'} Voice`}
                    </Button>
                  </div>
                </TabsContent>

                {/* Intelligence Tab */}
                <TabsContent value="intelligence" className="mt-0 space-y-6">
                  <div className="flex items-center justify-between p-4 bg-purple-500/5 rounded-lg border border-purple-500/10 mb-6">
                    <div className="flex items-center gap-3">
                      <Brain className="w-5 h-5 text-purple-400" />
                      <div>
                        <p className="text-sm font-black uppercase">LM Studio</p>
                        <p className="text-[10px] text-white/60 uppercase font-medium">Local AI coaching engine</p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label className="text-xs font-black text-white/60 uppercase">API URL</Label>
                      <Input
                        value={globalConfig.intelligence.apiUrl}
                        onChange={(e) => setGlobalConfig({ ...globalConfig, intelligence: { ...globalConfig.intelligence, apiUrl: e.target.value } })}
                        placeholder="http://localhost:1234/v1"
                        className="bg-white/5 border-white/10 font-mono"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-black text-white/60 uppercase">Default Model ID</Label>
                      {availableModels.length > 0 ? (
                        <Select
                          value={globalConfig.intelligence.defaultModel}
                          onValueChange={(val) => setGlobalConfig({ ...globalConfig, intelligence: { ...globalConfig.intelligence, defaultModel: val } })}
                        >
                          <SelectTrigger className="bg-white/5 border-white/10 font-mono">
                            <SelectValue placeholder="Select a model..." />
                          </SelectTrigger>
                          <SelectContent className="bg-zinc-900 border-white/15 text-white">
                            {availableModels.map((model, idx) => (
                              <SelectItem key={`${model.id || 'model'}-${idx}`} value={model.id} className="font-mono text-xs">
                                {model.id}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input
                          value={globalConfig.intelligence.defaultModel}
                          onChange={(e) => setGlobalConfig({ ...globalConfig, intelligence: { ...globalConfig.intelligence, defaultModel: e.target.value } })}
                          placeholder="No models found (Input manually)"
                          className="bg-white/5 border-white/10 font-mono"
                        />
                      )}
                      <p className="text-[10px] text-white/40">
                        {availableModels.length > 0
                          ? `${availableModels.length} models detected via LM Studio`
                          : "Ensure LM Studio server is running"}
                      </p>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-black text-white/60 uppercase">Persona</Label>
                      <Input
                        value={globalConfig.intelligence.persona}
                        disabled
                        className="bg-white/5 border-white/10 font-mono text-cyan-400"
                      />
                      <p className="text-[10px] text-white/40">Adrian Newey - Elite F1 Technical Director</p>
                    </div>
                  </div>
                </TabsContent>

                {/* Game Ports Tab */}
                <TabsContent value="games" className="mt-0 space-y-4">
                  <p className="text-xs text-white/60 mb-4">Default ports for each simulator. Most use shared memory and don&apos;t need a port.</p>
                  <div className="space-y-3">
                    {[
                      { id: 'iracing', name: 'iRacing', note: 'Shared Memory' },
                      { id: 'pmr', name: 'Project Motor Racing', port: 7576 },
                      { id: 'acc', name: 'Assetto Corsa Competizione', port: 9000 },
                      { id: 'acevo', name: 'ACC Evo', port: 9001 },
                      { id: 'lmu', name: 'Le Mans Ultimate', note: 'rF2 Shared Memory' },
                      { id: 'rennsport', name: 'Rennsport', port: 9000 },
                    ].map(g => (
                      <div key={g.id} className="flex items-center justify-between p-3 bg-white/5/50 border border-white/10/50 rounded-lg">
                        <span className="text-sm font-bold text-white">{g.name}</span>
                        {g.note ? (
                          <span className="text-xs text-white/60 font-mono">{g.note}</span>
                        ) : (
                          <Input
                            type="number"
                            value={globalConfig.games?.[g.id]?.port ?? g.port}
                            onChange={(e) => setGlobalConfig({
                              ...globalConfig,
                              games: {
                                ...globalConfig.games,
                                [g.id]: { ...globalConfig.games?.[g.id], port: parseInt(e.target.value) }
                              }
                            })}
                            className="w-24 bg-white/5 border-white/10 font-mono text-center"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </TabsContent>

                {/* Authentication Tab */}
                <TabsContent value="auth" className="mt-0 space-y-6">
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label className="text-xs font-black text-white/60 uppercase">Steam Sentry ID</Label>
                      <div className="flex gap-2">
                        <Input
                          value={globalConfig.auth?.steamId || ''}
                          onChange={(e) => setGlobalConfig({
                            ...globalConfig,
                            auth: { ...(globalConfig.auth || {}), steamId: e.target.value }
                          })}
                          placeholder="Detected from license..."
                          className="bg-white/5 border-white/10 font-mono flex-1"
                        />
                        <Button variant="outline" className="border-white/10" disabled>
                          <Trophy className="w-4 h-4 text-cyan-500/50" />
                        </Button>
                      </div>
                      <p className="text-[10px] text-white/40 uppercase">Used for profile syncing and license verification.</p>
                    </div>

                    <div className="space-y-2">
                      <Label className="text-xs font-black text-white/60 uppercase">iRacing Client ID (OAuth)</Label>
                      <Input
                        value={globalConfig.auth?.iracingClientId || ''}
                        onChange={(e) => setGlobalConfig({
                          ...globalConfig,
                          auth: { ...(globalConfig.auth || {}), iracingClientId: e.target.value }
                        })}
                        placeholder="OAuth2 Client ID"
                        className="bg-white/5 border-white/10 font-mono"
                      />
                      <p className="text-[10px] text-white/40 uppercase">Standardizes login flow across iRacing sessions.</p>
                    </div>
                  </div>
                </TabsContent>

                {/* Driver Identity Tab */}
                <TabsContent value="driver" className="mt-0">
                  <DriverSettings
                    config={globalConfig}
                    onChange={setGlobalConfig}
                  />
                </TabsContent>
              </div>

              <DialogFooter className="p-6 bg-white/5/10 border-t border-white/5 gap-3">
                <Button variant="ghost" className="text-white/60 hover:text-white" onClick={() => setIsGlobalSettingsOpen(false)}>
                  CANCEL
                </Button>
                <Button className="bg-cyan-500 hover:bg-cyan-400 text-zinc-950 font-black" onClick={saveGlobalConfig} disabled={isGlobalSaving}>
                  {isGlobalSaving ? 'SAVING...' : (
                    <>
                      <Save className="w-4 h-4 mr-2" /> SAVE CATHEDRAL CONFIG
                    </>
                  )}
                </Button>
              </DialogFooter>
            </Tabs>
          )}
        </DialogContent>
      </Dialog>

      <OnboardingWizard
        isOpen={isOnboardingOpen}
        onComplete={handleOnboardingComplete}
        onCancel={() => setIsOnboardingOpen(false)}
      />
    </div>

  );
}

function GlobalStatsHeader({ onSettingsClick, navigate, collectiveData, stats, games }) {
  const hero = stats || { streak: 0, driveTime: '0H 0M', totalLaps: 0, accuracy: '0%' };
  return (
    <section className="mb-16 relative">
      {/* Premium Hero Background for Stats */}
      <div className="absolute -inset-x-20 -top-20 -bottom-10 pointer-events-none opacity-40">
        <img
          src="assets/ui/launcher/stats_hero_bg.png"
          alt="hero-bg"
          className="w-full h-full object-cover mask-image-gradient"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#070708] via-transparent to-[#070708]" />
      </div>

      <div className="relative z-10">
        <div className="flex items-center justify-between mb-10 pb-6 border-b border-white/5">
          <div className="flex flex-col gap-1">
            <h1 className="text-4xl font-black uppercase tracking-tighter text-white">
              Sovereign <span className="text-cyan-500 font-outline-2 drop-shadow-[0_0_15px_rgba(6,182,212,0.5)]">Switchboard</span>
            </h1>
            <p className="text-[10px] font-black text-white/40 tracking-[0.4em] uppercase italic ml-1">Cathedral Intelligence Terminal v2.0</p>
          </div>

          <div className="flex items-center gap-4">
            <Badge variant="outline" className="bg-white/5 border-white/5 text-white/40 font-mono py-1.5 px-5 text-[9px] tracking-widest uppercase">
              DATA SYNC: <span className="text-emerald-500 ml-1">ENCRYPTED</span>
            </Badge>
            <Button
              variant="outline"
              size="sm"
              className="bg-purple-500/10 border-purple-500/20 text-purple-400 hover:bg-purple-500 hover:text-black hover:border-purple-500 gap-2 font-black text-[10px] tracking-wider h-10 px-6 transition-all duration-300 rounded-full"
              onClick={() => navigate('/MissionControl')}
            >
              <Activity className="w-4 h-4" />
              MISSION CONTROL
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="bg-cyan-500/10 border-cyan-500/20 text-cyan-400 hover:bg-cyan-500 hover:text-black hover:border-cyan-500 gap-2 font-black text-[10px] tracking-wider h-10 px-6 transition-all duration-300 rounded-full"
              onClick={onSettingsClick}
            >
              <Settings className="w-4 h-4" />
              TERMINAL CONFIG
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          {/* Compressed Stats - First 3 columns */}
          <StatCardCompact
            label="STREAK"
            value={hero.streak}
            iconImage="assets/ui/launcher/stat_streak_icon.png"
            color="#f59e0b"
          />
          <StatCardCompact
            label="DRIVE TIME"
            value={hero.driveTime}
            iconImage="assets/ui/launcher/stat_time_icon.png"
            color="#06b6d4"
          />
          <StatCardCompact
            label="LAPS"
            value={hero.totalLaps}
            iconImage="assets/ui/launcher/stat_laps_icon.png"
            color="#10b981"
          />

          {/* Collective Score Panel - Spans 2 columns */}
          <div className="md:col-span-2">
            <CollectiveScorePanel
              gameScores={collectiveData.gameScores}
              totalScore={collectiveData.totalScore}
              supportedGames={games}
              className="h-full"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

function GameCard({ game, gameScore, lastSession, statusData, onMouseEnter, onMouseLeave, onPlay, onConfig, onHistory, isLaunching }) {
  const isActive = game.status === 'ACTIVE';
  const isRegistered = statusData?.installed;
  const isRunning = statusData?.running;
  const isAdapterActive = statusData?.adapterConnected;

  return (
    <div
      className={`group relative h-[340px] rounded-2xl overflow-hidden cursor-pointer transition-all duration-500 border bg-white/5 ${isActive
        ? 'border-emerald-500/50 shadow-[0_0_40px_rgba(16,185,129,0.15)]'
        : 'border-white/10/50 hover:border-cyan-500/50 hover:shadow-[0_0_30px_rgba(34,211,238,0.15)]'
        }`}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {/* Dynamic Background Glow */}
      <div
        className="absolute inset-0 opacity-0 group-hover:opacity-20 transition-opacity duration-700 pointer-events-none"
        style={{
          background: `radial-gradient(circle at center, ${game.color}44 0%, transparent 70%)`
        }}
      ></div>

      {/* Background Cinematic / Static Image */}
      <div className="absolute inset-0 overflow-hidden">
        <img
          src={game.background}
          alt={game.name}
          className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105 opacity-40 group-hover:opacity-60 saturate-[0.8] group-hover:saturate-[1.2]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/40 to-transparent"></div>
        <div className="absolute inset-0 bg-black/20 group-hover:bg-transparent transition-colors duration-700"></div>
      </div>

      {/* Content */}
      <div className="absolute inset-0 p-6 flex flex-col z-10">
        {/* Top: Icon, Logo & Config Button */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            {/* Rank Cup - Replaces larger icon */}
            <RankCup score={gameScore} className="w-14 h-14" />
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <img src={game.logo} alt={game.name} className="h-5 w-auto object-contain filter drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]" />
                <span className={`text-[8px] px-1.5 py-0.5 rounded-full border font-black tracking-tighter ${isRegistered ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-zinc-800/50 border-white/5 text-zinc-500'
                  }`}>
                  {isRegistered ? 'REGISTERED' : 'UNMAPPED'}
                </span>
              </div>

              {/* Sovereign Status Cluster */}
              <div className="flex items-center gap-3 mt-1 px-1">
                <div className="flex items-center gap-1.5">
                  <div className={`w-1.5 h-1.5 rounded-full shadow-[0_0_8px] transition-all duration-500 ${isRunning ? 'bg-emerald-500 shadow-emerald-500' : 'bg-zinc-700 shadow-transparent'}`} />
                  <span className={`text-[8px] font-black uppercase tracking-widest ${isRunning ? 'text-emerald-400' : 'text-zinc-500'}`}>Running</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className={`w-1.5 h-1.5 rounded-full shadow-[0_0_8px] transition-all duration-500 ${isAdapterActive ? 'bg-emerald-500 shadow-emerald-500' : 'bg-zinc-700 shadow-transparent'}`} />
                  <span className={`text-[8px] font-black uppercase tracking-widest ${isAdapterActive ? 'text-emerald-400' : 'text-zinc-500'}`}>Adapter</span>
                </div>
              </div>

              {isActive && (
                <div className="mt-2 flex items-center gap-1.5 px-2 py-0.5 bg-emerald-500/20 border border-emerald-500/30 rounded-full w-fit backdrop-blur-sm">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-[9px] font-black text-emerald-400 uppercase tracking-widest">ACTIVE SESSION</span>
                </div>
              )}
            </div>
          </div>
          <button
            onClick={(e) => { e.stopPropagation(); onConfig(); }}
            className="p-2 bg-black/50 backdrop-blur-md border border-white/10 rounded-lg text-white/70 hover:text-cyan-400 hover:border-cyan-500/30 transition-all hover:bg-black/70"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>

        {/* Middle: Last Session Info or Overlay Message */}
        <div className="flex-1 flex flex-col justify-end mb-4">
          {lastSession ? (
            (() => {
              // Calculate tier for this session
              const benchmark = lastSession.track && lastSession.car 
                ? findBenchmark(lastSession.track, lastSession.car)
                : null;
              const tier = benchmark && lastSession.bestLapMs > 0
                ? getLapTimeTier(lastSession.bestLapMs, benchmark.platinumTimeMs, benchmark.bronzeTimeMs)
                : null;
              const tierName = tier?.name?.toLowerCase();
              const showTier = tierName && tierName !== 'unranked';

              return (
                <div className="p-4 bg-black/60 backdrop-blur-md border border-white/5 rounded-xl group-hover:border-white/10 transition-colors">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[9px] font-black text-white/70 tracking-widest uppercase flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> {lastSession.date}
                    </span>
                    {!isActive && (
                      <Badge className="bg-cyan-500/10 text-cyan-400 border-cyan-500/20 text-[8px] px-1.5 h-4 font-black">
                        LAST SESSION
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-3 mb-2">
                    <Monitor className="w-4 h-4 text-cyan-400/70" />
                    <span className="text-sm font-bold text-white/90 truncate">{lastSession.track}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-3 border-t border-white/5 pt-3 mt-1">
                    <div>
                      <div className="text-[8px] font-black text-white/40 uppercase tracking-tighter">Best Lap</div>
                      <div className="flex items-center gap-1.5">
                        {showTier && <TierChalice tier={tierName} size="sm" />}
                        <span className="text-[11px] font-mono font-bold text-white">{lastSession.bestLap || '--:--'}</span>
                      </div>
                    </div>
                    <div>
                      <div className="text-[8px] font-black text-white/40 uppercase tracking-tighter">Total Laps</div>
                      <div className="text-[11px] font-mono font-bold text-white">{lastSession.laps || 0}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[8px] font-black text-white/40 uppercase tracking-tighter text-right">DNA Score</div>
                      <div className="text-[11px] font-mono font-bold text-cyan-400">{lastSession.accuracy || 'N/A'}</div>
                    </div>
                  </div>
                </div>
              );
            })()
          ) : (
            <div className="flex items-center justify-start">
              <div className="px-3 py-1 bg-black/40 backdrop-blur-sm rounded-full border border-white/5 opacity-60 group-hover:opacity-100 transition-opacity">
                <span className="text-[9px] font-black text-white/30 uppercase tracking-[0.2em] italic group-hover:text-white/50">
                  No telemetry heartbeats recorded
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Bottom: Play Button */}
        <div className="mt-auto flex items-center justify-between">
          <button
            onClick={(e) => { e.stopPropagation(); if (!isLaunching) onPlay(); }}
            disabled={isLaunching}
            className={`flex items-center gap-3 group/btn px-4 py-2 rounded-full transition-all ${isActive ? 'bg-emerald-500 text-white/10 shadow-[0_0_20px_rgba(16,185,129,0.3)]' : isLaunching ? 'bg-cyan-500/20 text-cyan-400' : 'hover:bg-cyan-500/10'
              }`}
          >
            <div className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform group-hover/btn:scale-110 ${isActive ? 'bg-black' : isLaunching ? 'bg-cyan-500/50' : 'bg-cyan-500 shadow-[0_0_15px_rgba(34,211,238,0.4)]'
              }`}>
              {isLaunching ? (
                <div className="w-3 h-3 border-2 border-zinc-950 border-t-transparent rounded-full animate-spin" />
              ) : (
                <Play className={`w-3 h-3 fill-current ml-0.5 ${isActive ? 'text-emerald-400' : 'text-zinc-950'}`} />
              )}
            </div>
            <span className={`text-[10px] font-black uppercase tracking-[0.2em] ${isActive ? 'text-white/10' : 'text-white/80 group-hover/btn:text-white'}`}>
              {isActive ? 'RESUME SESSION' : isLaunching ? 'INITIALIZING...' : `LAUNCH ${game.name}`}
            </span>
          </button>

          <div className="flex gap-1">
            <button
              onClick={(e) => { e.stopPropagation(); onHistory(); }}
              className="p-2 text-white/30 hover:text-cyan-500 transition-colors"
            >
              <History className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Sub-status overlay */}
      {!isActive && game.status !== 'IDLE' && (
        <div className="absolute inset-x-0 bottom-0 p-1.5 bg-amber-500/10 backdrop-blur-md border-t border-amber-500/20 text-center z-20">
          <p className="text-[8px] font-bold text-amber-500 uppercase tracking-widest">{game.status}</p>
        </div>
      )}

      {/* Visual Accent */}
      <div
        className={`absolute bottom-0 left-0 w-full h-1 transition-all duration-500 z-30 ${isActive ? 'opacity-100 h-1.5' : 'opacity-50 group-hover:opacity-100'}`}
        style={{ backgroundColor: isActive ? '#10b981' : game.color }}
      ></div>
    </div>
  );
}

function StatCardCompact({ label, value, iconImage, color, tooltip }) {
  const tooltipDescriptions = {
    'STREAK': 'Consecutive days you\'ve completed valid laps. Keep driving daily to build your streak!',
    'DRIVE TIME': 'Total time spent on clean, valid laps across all sims. Only quality driving counts!',
    'LAPS': 'Total valid laps completed across all racing sims. Build your experience!'
  };

  const description = tooltip || tooltipDescriptions[label] || '';

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Card className="bg-white/5 backdrop-blur-xl border-white/10 overflow-hidden relative group transition-all duration-500 hover:border-white/20 h-full cursor-help">
            <div
              className="absolute top-0 left-0 w-full h-0.5 opacity-50 group-hover:opacity-100 transition-opacity"
              style={{ background: `linear-gradient(90deg, transparent, ${color}, transparent)` }}
            />
            <CardContent className="p-4 flex items-center gap-3">
              <div className="w-10 h-10 relative flex items-center justify-center shrink-0">
                <div className="absolute inset-0 bg-white/5 rounded-full blur-sm" />
                <img src={iconImage} alt={label} className="w-8 h-8 object-contain relative z-10" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-[9px] font-black text-white/40 tracking-[0.15em] uppercase truncate">{label}</span>
                <span className="text-xl font-black text-white group-hover:text-cyan-400 transition-colors duration-500">{value}</span>
              </div>
            </CardContent>
          </Card>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="bg-black/95 border-white/10 p-3 max-w-xs">
          <p className="text-xs text-white/80">{description}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
