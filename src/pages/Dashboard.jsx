import { useEffect, useMemo, useState } from 'react';
import { apiClient } from '@/api/apiClient';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@core/components/ui/tabs";
import { Badge } from "@core/components/ui/badge";
import { Button } from "@core/components/ui/button";
import { Card, CardContent } from "@core/components/ui/card";
import { useAdapterController } from '@/context/AdapterControllerContext.jsx';
import TelemetryMonitor from '@core/components/telemetry/TelemetryMonitor';
import { Dialog, DialogContent, DialogTrigger } from "@core/components/ui/dialog";
import {
  Gauge,
  History,
  BookOpen,
  Wrench,
  Activity,
  Zap,
  Settings,
  Users,
  ArrowLeftRight,
  TrendingUp,
  Gamepad2,
  Trophy,
  Sparkles,
  Brain,
  MessageSquare,
  GraduationCap,
  Rocket,
  Loader2,
  ExternalLink,
  LayoutDashboard
} from 'lucide-react';
import { toast } from 'sonner';
import { callLLM } from '@/utils/llmClient';
import { SetupGeneratorService } from '@/lib/setup-generator-service';

import ddreLogo from '@/assets/game-icons/DDRE.ico';

// Game Assets
import accIcon from '@/assets/games/acc.png';
import acevoIcon from '@/assets/games/accevo.png';
import iracingIcon from '@/assets/games/iracing.png';
import lmuIcon from '@/assets/games/lmu.png';
import pmrIcon from '@/assets/games/PMR.png';
import rennsportIcon from '@/assets/games/rennsport.png';

import SetupForm from '@core/components/setup/SetupForm';
import SetupAdvice from '@core/components/setup/SetupAdvice';
import SetupAdviceModal from '@core/components/setup/SetupAdviceModal';
import { HANDLING_LABELS } from '@core/components/setup/IssueDefinitions';
import SetupHistory from '@core/components/setup/SetupHistory';
import QuickReference from '@core/components/setup/QuickReference';
import TTSSettings from '@core/components/setup/TTSSettings';
import LLMSettings from '@core/components/setup/LLMSettings';
import CommunitySetups from '@core/components/setup/CommunitySetups';
import CompareSetups from '@core/components/setup/CompareSetups';
import DriverDNAConfig from '@core/components/setup/DriverDNAConfig';
import SetupConfiguration from '@core/components/setup/SetupConfiguration';
import TelemetryUpload from '@core/components/telemetry/TelemetryUpload';
import { TimeSeriesChart, GGDiagram, TireHeatmap, DriverInputPanel } from '@core/components/telemetry';
import TelemetryCharts from '@core/components/telemetry/TelemetryCharts';
import AITelemetryInsights from '@core/components/telemetry/AITelemetryInsights';
import TelemetryOverlayConfig from '@core/components/telemetry/TelemetryOverlayConfig';
import LiveTelemetry from '@core/components/telemetry/LiveTelemetry';
import MultiSimRouter from '@core/components/telemetry/MultiSimRouter';
import TelemetryTabContent from '@core/components/telemetry/TelemetryTabContent';
import SteamProfile from '@core/components/steam/SteamProfile';
import SteamDiagnostics from '@core/components/steam/SteamDiagnostics';
import DriverCoaching from '@core/components/setup/DriverCoaching';
import LeaderboardView from '@core/components/leaderboard/LeaderboardView';
import CoachingProgressAnalyzer from '@core/components/telemetry/CoachingProgressAnalyzer';
import WelcomeFlow from '@core/components/dashboard/WelcomeFlow';
import QuickActions from '@core/components/dashboard/QuickActions';
import StatsOverview from '@core/components/dashboard/StatsOverview';
import RecentActivity from '@core/components/dashboard/RecentActivity';
import DriverLogbook from '@core/components/dashboard/DriverLogbook';
import SessionHistory from '@core/components/telemetry/SessionHistory';
import LeaderboardPage from '@core/components/leaderboard/LeaderboardPage';
import PerformancePrediction from '@core/components/performance/PerformancePrediction';
import CoachingChatbot from '@core/components/coaching/CoachingChatbot';
import TokenCounter from '@core/components/coaching/TokenCounter';
import Library from '@/pages/Library';
import Achievements from '@/pages/Achievements';
import AudioDeviceSettings from '@core/components/setup/AudioDeviceSettings';
import ASRSettings from '@core/components/setup/ASRSettings';
import LiveCoachMonitor from '@core/components/coaching/LiveCoachMonitor';
import BinaryAnalyzer from '@core/components/setup/BinaryAnalyzer';
import SetupCorrelationEngine from '@core/components/analysis/SetupCorrelationEngine';
import ColorCustomization from '@core/components/settings/ColorCustomization';
import BackendStatus from '@core/components/dashboard/BackendStatus';
import TrackConditionsPanel from '@core/components/dashboard/TrackConditionsPanel';
import SetupSubjectsPanel from '@core/components/dashboard/SetupSubjectsPanel';
import CoachingGoalsPanel from '@core/components/dashboard/CoachingGoalsPanel';
import SavedWorkPanel from '@core/components/setup/SavedWorkPanel';
import SteamSettings from '@core/components/settings/SteamSettings';
import IRacingSettings from '@core/components/settings/IRacingSettings';
import DiscordSettings from '@core/components/settings/DiscordSettings';
// Core Dashboard Components
import RigProfile from '@core/components/dashboard/RigProfile';
import ProgressionDashboard from '@core/components/dashboard/ProgressionDashboard';
import AceStaticPanel from '@core/components/dashboard/AceStaticPanel';
import RitualConsole from '@core/components/automation/RitualConsole';
import StrategyPanel from '@core/components/strategy/StrategyPanel';

// Session Integration (Unified)
import { useTelemetrySession } from '@shared/hooks/useTelemetrySession';
import ReplaySyncPanel from '@core/components/replay/ReplaySyncPanel';
import TrackMap from '@core/components/telemetry/TrackMap';
import LiveMetricsTable from '@core/components/telemetry/LiveMetricsTable';
import DriverRatingPlate from '@core/components/dashboard/DriverRatingPlate';
import EliteChallengeLadder from '@core/components/dashboard/EliteChallengeLadder';
import DNAChart from '@core/components/dashboard/DNAChart';
import DNAProfilePanel from '@core/components/dashboard/DNAProfilePanel';
import CornerMasteryHeatmap from '@core/components/dashboard/CornerMasteryHeatmap';
import TelemetryHealthPanel from '@core/components/telemetry/TelemetryHealthPanel';
import { calculateDriverScore } from '@/utils/scoreCalculation';
import { liveAITargetService } from '@/lib/live-ai-target-service';

const GAME_COLORS = {
  acc: 'purple',
  acevo: 'rose',
  lmu: 'cyan',
  pmr: 'amber',
  iracing: 'emerald',
  rennsport: 'green'
};

const REVERSE_STEAM_GAME_MAPPING = {
  acc: 805550,
  acevo: 3058630,
  iracing: 266410,
  lmu: 2207900,
  pmr: 299970,
};



export default function Dashboard() {
  const { activeAdapter } = useAdapterController();
  const [activeTab, setActiveTab] = useState('analyze');
  const [currentAdvice, setCurrentAdvice] = useState(null);
  const [currentCoaching, setCurrentCoaching] = useState(null);
  const [currentSession, setCurrentSession] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiTarget, setAiTarget] = useState({ isAnalyzing: false, target: null, context: null });
  const [showTelemetryMonitor, setShowTelemetryMonitor] = useState(false);
  const [currentlyPlaying, setCurrentlyPlaying] = useState(null);
  const [liveTelemetryData, setLiveTelemetryData] = useState(null);
  const [isLiveTelemetryConnected, setIsLiveTelemetryConnected] = useState(false);
  const [referenceLayout, setReferenceLayout] = useState(null);
  const [isLegacy, setIsLegacy] = useState(false);
  const [voiceId, setVoiceId] = useState(null);
  const [lastAnalysisMode, setLastAnalysisMode] = useState('both');
  const [showAdviceModal, setShowAdviceModal] = useState(false);
  const [showDriverLogbook, setShowDriverLogbook] = useState(false);
  const [sessionTokens, setSessionTokens] = useState(0);

  // 🏎️ Multi-Sim Session Context - live telemetry and session data
  const activeGameId = activeAdapter?.id?.toLowerCase() || currentlyPlaying?.gameCode || currentSession?.game || 'iracing';
  const sovereignSession = useTelemetrySession(activeGameId);
  const [telemetrySample, setTelemetrySample] = useState(null);
  const queryClient = useQueryClient();

  const { data: sessions = [], isLoading: sessionsLoading } = useQuery({
    queryKey: ['setupSessions'],
    queryFn: () => apiClient.entities.SetupSession.list('-created_date', 50),
  });

  const { data: communitySetups = [] } = useQuery({
    queryKey: ['communitySetups'],
    queryFn: () => apiClient.entities.SetupSession.filter({ is_shared: true }, '-created_date', 100),
  });

  useEffect(() => {
    const loadConfig = async () => {
      if (window.electronAPI?.invoke) {
        const result = await window.electronAPI.invoke('app:getGlobalConfig');
        if (result.success && result.config.voice?.voiceId) {
          setVoiceId(result.config.voice.voiceId);
          console.log('[Dashboard] Loaded voiceId from global config:', result.config.voice.voiceId);
        }
      } else {
        const savedVoiceId = localStorage.getItem('tts_voice_id');
        if (savedVoiceId) setVoiceId(savedVoiceId);
      }
    };
    loadConfig();

    // Check what game is currently running
    checkCurrentGame();
    const interval = setInterval(checkCurrentGame, 30000); // Check every 30s

    // Listen for Menu Navigation
    return () => clearInterval(interval);
  }, []);

  // Listen for Live Telemetry and Adapter State from Electron
  useEffect(() => {
    if (!window.electronAPI?.on) return;

    const cleanupStatus = window.electronAPI.on('adapter:statusChange', (data) => {
      console.log('[Dashboard] Adapter status change:', data);

      const isRunning = data.state === 'running';
      const gameCode = data.game || data.active;

      if (isRunning) {
        setIsLiveTelemetryConnected(true);

        // Auto-detect game if it's reported as running
        if (gameCode && (!currentlyPlaying || currentlyPlaying.gameCode !== gameCode)) {
          setCurrentlyPlaying({
            gameCode: gameCode,
            gameName: gameCode.toUpperCase(), // Generic name
            isSupported: true
          });
        }
      } else {
        setIsLiveTelemetryConnected(false);
      }
    });

    const cleanupTelemetry = window.electronAPI.on('telemetry:update', (data) => {
      if (data?.sample) {
        setLiveTelemetryData(data);
        setIsLiveTelemetryConnected(true);
      }
    });

    const cleanupSession = window.electronAPI.on('telemetry:sessionInfo', (info) => {
      console.log('[Dashboard] Session Info updated:', info);
      if (info.trackName || info.carName) {
        // Enriched live data with session context
        setLiveTelemetryData(prev => ({
          ...prev,
          trackName: info.trackName || prev?.trackName,
          carName: info.carName || prev?.carName,
          trackConfig: info.trackConfig || prev?.trackConfig
        }));
      }
    });

    return () => {
      if (cleanupStatus) cleanupStatus();
      if (cleanupSession) cleanupSession();
      if (cleanupTelemetry) cleanupTelemetry();
    };
  }, [currentlyPlaying]);

  // --------------------------------------------------------------
  // Auto-switch to the Workspace tab when a live stream is detected
  // --------------------------------------------------------------
  useEffect(() => {
    if (isLiveTelemetryConnected) {
      setActiveTab('workspace');
    }
  }, [isLiveTelemetryConnected]);

  // Trigger AI Oracle updates on context change
  useEffect(() => {
    if (liveTelemetryData?.trackName && liveTelemetryData?.carName) {
      liveAITargetService.updateContext({
        trackName: liveTelemetryData.trackName,
        carName: liveTelemetryData.carName,
        trackTemp: liveTelemetryData.sample?.weather?.trackTemp || 30,
        airTemp: liveTelemetryData.sample?.weather?.airTemp || 25,
        weatherCondition: liveTelemetryData.sample?.weather?.condition || 'dry',
        sessionType: 'practice', // Default to practice for targets
        sessions: sessions // Passing sessions for historical analysis
      });
    }
  }, [liveTelemetryData?.trackName, liveTelemetryData?.carName, liveTelemetryData?.sample?.weather?.trackTemp, sessions]);

  // Apply color theme when game changes
  useEffect(() => {
    const game = currentlyPlaying?.gameCode || currentSession?.game || 'pmr';
    applyGameColor(game);
  }, [currentlyPlaying, currentSession]);

  // Listen for color changes from settings
  useEffect(() => {
    const handleColorChange = (e) => {
      applyGameColor(e.detail.game);
    };
    window.addEventListener('gameColorChanged', handleColorChange);
    return () => window.removeEventListener('gameColorChanged', handleColorChange);
  }, []);

  const applyGameColor = (game) => {
    const customColors = JSON.parse(localStorage.getItem('custom_game_colors') || '{}');
    const defaultColors = {
      acc: '#a855f7',
      acevo: '#f43f5e',
      lmu: '#06b6d4',
      pmr: '#f59e0b',
      iracing: '#10b981',
      rennsport: '#22c55e'
    };

    const color = customColors[game] || defaultColors[game] || '#f43f5e';
    document.documentElement.style.setProperty('--game-color', color);

    // Convert hex to RGB
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(color);
    const rgb = result ? `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}` : '244, 63, 94';
    document.documentElement.style.setProperty('--game-color-rgb', rgb);
  };

  // Fetch reference layout for track map
  useEffect(() => {
    async function fetchReferenceLayout() {
      const trackName = liveTelemetryData?.trackName || currentSession?.track_name;
      if (!trackName || trackName === 'None') return;

      try {
        if (typeof window !== 'undefined' && window.electronAPI) {
          const res = await window.electronAPI.laps.getBest(trackName, {}, 1);
          if (res.success && res.data && res.data.length > 0 && res.data[0].layout) {
            setReferenceLayout(res.data[0].layout);
          }
        }
      } catch (error) {
        console.error('Failed to fetch reference layout:', error);
      }
    }

    fetchReferenceLayout();
  }, [liveTelemetryData?.trackName, currentSession?.track_name]);

  const checkCurrentGame = async () => {
    // We now allow parallel detection: Steam + Telemetry Adapters
    // This provides a more robust 'currentlyPlaying' state.

    // In dev browser there is no functions backend; avoid noisy 404s
    if (import.meta?.env?.DEV) {
      return;
    }

    try {
      const response = await fetch('/api/functions/steam-get-current-game', { method: 'POST' });
      if (!response.ok) {
        console.warn('Steam current game endpoint unavailable, skipping detection.');
        setCurrentlyPlaying(null);
        return;
      }

      const data = await response.json().catch(() => ({ error: 'invalid json' }));

      console.log('Game detection response:', data);

      if (data.error) {
        console.log('Game detection error:', data.error);
        setCurrentlyPlaying(null);
        return;
      }

      if (data.isSupported && data.gameCode) {
        setCurrentlyPlaying(data);
        console.log('Currently playing:', data.gameName);
      } else if (data.isPlaying) {
        console.log('Playing unsupported game:', data.gameName);
        setCurrentlyPlaying(null);
      } else {
        console.log('Not currently playing any game');
        setCurrentlyPlaying(null);
      }
    } catch (error) {
      console.error('Game detection failed:', error);
    }
  };

  const handleSaveVoice = (newVoiceId) => {
    setVoiceId(newVoiceId);
    localStorage.setItem('tts_voice_id', newVoiceId);
  };

  // Get current driver score based on context
  const parseTimeToSeconds = (timeStr) => {
    if (!timeStr) return null;
    const parts = timeStr.split(':');
    if (parts.length === 2) {
      const [mins, secs] = parts;
      return parseFloat(mins) * 60 + parseFloat(secs);
    }
    return parseFloat(timeStr);
  };

  const aiDelta = useMemo(() => {
    const targetTime = aiTarget?.target?.mostLikely;
    const currentLapTime = liveTelemetryData?.sample?.lapCurrentTime;
    const distPct = liveTelemetryData?.sample?.lapDistPct;

    if (!targetTime || currentLapTime === undefined || distPct === undefined || distPct <= 0) return null;

    const targetSecs = parseTimeToSeconds(targetTime);
    const expectedTimeAtDist = targetSecs * (distPct / 100);
    return currentLapTime - expectedTimeAtDist;
  }, [aiTarget?.target?.mostLikely, liveTelemetryData?.sample?.lapCurrentTime, liveTelemetryData?.sample?.lapDistPct]);

  const driverScoreResult = useMemo(() => {
    if (!sessions || sessions.length === 0 || sessionsLoading) return { overall: 0, dna: {} };

    const gameCode = activeAdapter?.id?.toLowerCase() || currentlyPlaying?.gameCode || currentSession?.game || null;
    return calculateDriverScore(sessions, gameCode);
  }, [sessions, sessionsLoading, currentlyPlaying, currentSession, activeAdapter]);

  const driverScore = driverScoreResult.overall;
  const driverDNA = driverScoreResult.dna;
  const sectorDNA = driverScoreResult.sectorDNA;
  const trackMastery = driverScoreResult.trackMastery;
  const sectorTrends = driverScoreResult.sectorTrends;

  const livePlayerPos = useMemo(() => {
    if (liveTelemetryData?.sample?.lapDistPct !== undefined && referenceLayout?.length > 0) {
      const pct = liveTelemetryData.sample.lapDistPct / 100;
      const idx = Math.floor(pct * (referenceLayout.length - 1));
      const point = referenceLayout[idx];
      return { x: point[0], y: point[1], z: point[2] };
    }
    return liveTelemetryData?.sample?.position || liveTelemetryData?.sample?.chassis?.posWS;
  }, [liveTelemetryData?.sample?.lapDistPct, liveTelemetryData?.sample?.position, liveTelemetryData?.sample?.chassis?.posWS, referenceLayout]);

  const currentGameColor = useMemo(() => {
    const game = activeAdapter?.id?.toLowerCase() || currentlyPlaying?.gameCode || currentSession?.game || 'rose';
    return GAME_COLORS[game] || 'rose';
  }, [currentlyPlaying, currentSession, activeAdapter]);

  const createSessionMutation = useMutation({
    mutationFn: (data) => apiClient.entities.SetupSession.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['setupSessions'] });
    },
  });

  const deleteSessionMutation = useMutation({
    mutationFn: (id) => apiClient.entities.SetupSession.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['setupSessions'] });
      toast.success('Session deleted');
    },
  });

  const shareSessionMutation = useMutation({
    mutationFn: async (sessionId) => {
      const shareId = `${sessionId}-${Date.now()}`;
      await apiClient.entities.SetupSession.update(sessionId, {
        is_shared: true,
        share_id: shareId
      });
      return shareId;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['setupSessions'] });
      queryClient.invalidateQueries({ queryKey: ['communitySetups'] });
      const shareUrl = window.location.href;
      navigator.clipboard.writeText(shareUrl);
      toast.success('Share link copied to clipboard!');
    },
  });

  const handleShare = async (sessionId) => {
    await shareSessionMutation.mutateAsync(sessionId);
  };

  const handleAnalyze = async (formData, mode = 'both') => {
    setIsAnalyzing(true);
    setLastAnalysisMode(mode);

    // Clear specific state only if being recalculated, otherwise preserve for combined session
    if (mode === 'setup' || mode === 'both') setCurrentAdvice(null);
    if (mode === 'coaching' || mode === 'both') setCurrentCoaching(null);

    // 1. Process Handling Issues for Database Tracking
    const issueEntries = (formData.handling_issues || []).map(item =>
      typeof item === 'string'
        ? { id: item, phases: ['unspecified'] }
        : { id: item.id, phases: (item.phases && item.phases.length > 0) ? item.phases : ['unspecified'] }
    );

    if (issueEntries.length > 0) {
      const issueReports = issueEntries.flatMap(entry =>
        (entry.phases || ['unspecified']).map(phase => ({
          issue_id: entry.id,
          issue_label: HANDLING_LABELS[entry.id] || entry.id,
          phase,
          category: 'handling',
          game: formData.game,
          track_name: formData.track_name,
          car_name: formData.car_name,
          weather: formData.weather_condition,
          session_type: formData.session_type,
          session_id: null
        }))
      );
      formData._issueReports = issueReports;
    }

    const issueLabels = issueEntries.map(e => HANDLING_LABELS[e.id] || e.id);

    try {
      // Initialize with existing data from current state if we're only updating one part
      let setupResponse = mode === 'coaching' ? currentAdvice : null;
      let configurations = mode === 'coaching' ? (currentSession?.setup_configurations || []) : [];
      let coachingResponse = mode === 'setup' ? currentCoaching : null;

      // --- PHASE 1: CATHEDRAL SETUP ENGINEERING ---
      if (mode === 'setup' || mode === 'both') {
        toast.info('Initiating Cathedral Setup Engineering Analysis...');

        // Scrub coaching goals to keep the engineer focused on technical parameters
        const setupFeedback = {
          ...formData,
          coaching_goals: []
        };

        const generationResult = await SetupGeneratorService.generate(
          formData,
          setupFeedback,
          formData.current_setup,
          currentTelemetry
        );

        setupResponse = generationResult.fullText;
        configurations = generationResult.report.configurations || [];

        if (!generationResult.isValid) {
          toast.warning('Setup generated with minor validation corrections.');
        }
      }

      // --- PHASE 2: DRIVER TECHNIQUE COACHING ---
      if (mode === 'coaching' || mode === 'both') {
        toast.info('Consulting Driver Coaching AI...');

        const goalLabels = (formData.coaching_goals || []).map(id => {
          const goals = {
            lap_time: 'Reduce Lap Time',
            consistency: 'Improve Consistency',
            racecraft: 'Better Racecraft',
            tire_management: 'Tire Management',
            fuel_efficiency: 'Fuel Efficiency',
            wet_weather: 'Wet Weather Skills'
          };
          return goals[id];
        }).filter(Boolean);

        let telemetryCoachingContext = '';
        if (currentTelemetry && currentTelemetry.statistics) {
          const stats = currentTelemetry.statistics.channels;
          telemetryCoachingContext = `
            ## TELEMETRY-BASED DRIVING ANALYSIS:
            Available Data: ${currentTelemetry.statistics.availableChannels.join(', ')}
            Session Duration: ${currentTelemetry.statistics.duration?.toFixed(1)}s
            
            ${stats.throttle ? `- Throttle: Avg ${stats.throttle.avg?.toFixed(1)}%, Max ${stats.throttle.max?.toFixed(1)}%` : ''}
            ${stats.brake ? `- Brake: Avg ${stats.brake.avg?.toFixed(1)}%, Max ${stats.brake.max?.toFixed(1)}%` : ''}
            ${stats.speed ? `- Speed: Max ${stats.speed.max?.toFixed(1)} km/h, Avg ${stats.speed.avg?.toFixed(1)} km/h` : ''}
            ${stats.steering ? `- Steering Range: ${stats.steering.min?.toFixed(1)}° to ${stats.steering.max?.toFixed(1)}°` : ''}
          `;
        }

        const coachingPrompt = `You are a professional racing driver coach for ${formData.game?.toUpperCase() || 'PROJECT MOTOR RACING'}. 
          Provide personalized, data-driven technique advice for ${formData.car_name} at ${formData.track_name}.
          
          **Coaching Goals:** ${goalLabels.length > 0 ? goalLabels.join(', ') : 'General Pace Improvement'}
          **Handling Issues Reported by Driver:** ${issueLabels.length > 0 ? issueLabels.join(', ') : 'None'}
          **Driver Feedback:** ${formData.driver_feedback || 'None provided'}
          
          ${telemetryCoachingContext}
          
          **Your Task:**
          Provide 3-5 highly specific, actionable driving technique tips. Reference specific corners at ${formData.track_name} (brake markers, apexes). 
          Explain the physics (e.g. why trail-braking helps rotation here).
          
          Format your response with these sections:
          🎯 Primary Focus (Top area for improvement)
          🏁 Corner-Specific Techniques (Detailed corner analysis)
          📊 Telemetry-Based Improvements (Specific input advice)
          ⚡ Immediate Actions (Quick wins for the next lap)`;

        coachingResponse = await callLLM(coachingPrompt);
      }

      // --- PHASE 3: SESSION PERSISTENCE & UI UPDATE ---
      const sessionData = {
        ...formData,
        game: formData.game || 'acevo',
        ai_advice: setupResponse,
        driver_coaching: coachingResponse,
        setup_configurations: configurations,
      };

      const newSession = await createSessionMutation.mutateAsync(sessionData);

      // Log handling issues to database if present
      if (formData._issueReports && formData._issueReports.length > 0) {
        const reportsWithSession = formData._issueReports.map(r => ({
          ...r,
          session_id: newSession.id
        }));
        await apiClient.entities.HandlingIssueReport.bulkCreate(reportsWithSession);
      }

      // Update global states
      setCurrentAdvice(setupResponse);
      setCurrentCoaching(coachingResponse);
      setCurrentSession({ ...sessionData, id: newSession.id });
      setShowAdviceModal(true);

      // Evaluate achievements
      const userId = localStorage.getItem('userId') || 'anonymous';
      try {
        await fetch('/api/evaluate-achievements', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId })
        });
      } catch (e) { console.error('Achievement evaluation error:', e); }

      toast.success(mode === 'both' ? 'Analysis and coaching complete!' :
        mode === 'setup' ? 'Setup analysis complete!' : 'Driver coaching complete!');
    } catch (error) {
      toast.error('Failed to complete analysis. Please try again.');
      console.error('Analysis error:', error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSelectSession = (session) => {
    setCurrentAdvice(session.ai_advice);
    setCurrentCoaching(session.driver_coaching);
    setCurrentSession(session);
    setActiveTab('analyze');
  };

  const handleLaunchGame = () => {
    if (!window?.electronAPI?.shell) return;

    const gameId = activeAdapter?.id?.toLowerCase() || currentlyPlaying?.gameCode || currentSession?.game || 'acevo';
    const appId = REVERSE_STEAM_GAME_MAPPING[gameId];

    if (!appId) {
      toast.error(`No Steam App ID found for ${gameId}`);
      return;
    }

    toast.info(`Igniting ${gameId.toUpperCase()}...`);
    setActiveTab('workspace'); // Immediate transition to cinematic
    window.electronAPI.shell.openExternal(`steam://run/${appId}`);
  };

  const GAME_ICONS = {
    acc: accIcon,
    acevo: acevoIcon,
    iracing: iracingIcon,
    lmu: lmuIcon,
    pmr: pmrIcon,
    rennsport: rennsportIcon
  };

  return (
    <div className="min-h-screen bg-black">
      <WelcomeFlow />

      {/* Header */}
      <div className={`border-b border-white/10 bg-white/5/50 backdrop-blur sticky top-0 z-10 border-b-${currentGameColor}-500/20`}>
        <div className="w-full px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`p-1.5 bg-black/50 border border-white/10 rounded-xl shadow-lg shadow-${currentGameColor}-500/10`}>
                <img src={ddreLogo} alt="DDRE" className="w-8 h-8 object-contain" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white">
                  <span className="text-game-color">Data Driven</span> Race Engineer
                </h1>
                <p className="text-white/60 text-sm">DDRE • Licensed to Black-Net Systems</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-9 flex items-center">
                <BackendStatus compact />
              </div>

              {/* Ignition/Game Launch Button */}
              {window.electronAPI && (
                <>
                  <button
                    onClick={handleLaunchGame}
                    className={`h-9 px-3 flex items-center justify-center group relative bg-white/5 border border-white/10 rounded-lg transition-all duration-300 hover:border-game-color hover:shadow-[0_0_15px_rgba(var(--game-color-rgb),0.3)] ${isLiveTelemetryConnected ? 'border-game-color bg-white/5/80 shadow-[0_0_10px_rgba(var(--game-color-rgb),0.2)]' : ''}`}
                    title={`Launch ${currentGameColor === 'iracing' ? 'iRacing' : currentGameColor.toUpperCase()}`}
                  >
                    {GAME_ICONS[(activeAdapter?.id?.toLowerCase() || currentlyPlaying?.gameCode || currentSession?.game || 'pmr')] ? (
                      <img
                        src={GAME_ICONS[(activeAdapter?.id?.toLowerCase() || currentlyPlaying?.gameCode || currentSession?.game || 'pmr')]}
                        alt="Game Icon"
                        className={`w-5 h-5 object-contain opacity-80 group-hover:opacity-100 transition-opacity ${isLiveTelemetryConnected ? 'opacity-100' : ''}`}
                      />
                    ) : (
                      <Rocket className="w-4 h-4 text-white/80 group-hover:text-game-color group-hover:animate-pulse" />
                    )}
                  </button>

                  {/* Start Telemetry Button (Hidden if connected) */}
                  {!isLiveTelemetryConnected && (
                    <button
                      onClick={async () => {
                        try {
                          const result = await window.electronAPI.adapters.start('IRacing');
                          if (result.ok) {
                            toast.success('Telemetry adapter started');
                          } else {
                            toast.error('Failed to start telemetry adapter');
                          }
                        } catch (err) {
                          toast.error(`Error starting telemetry: ${err.message}`);
                        }
                      }}
                      className="h-9 px-3 flex items-center justify-center group relative bg-white/5 border border-white/10 rounded-lg transition-all duration-300 hover:border-emerald-500 hover:shadow-[0_0_15px_rgba(16,185,129,0.3)]"
                      title="Start Telemetry Adapter"
                    >
                      <Activity className="w-4 h-4 text-white/80 group-hover:text-emerald-400 group-hover:animate-pulse" />
                    </button>
                  )}
                </>
              )}

              {/* Active Sim Badge with Icon Upgrade */}
              {(activeAdapter?.id || currentlyPlaying) && (
                <Badge variant="outline" className={`h-9 bg-${currentGameColor}-500/10 text-${currentGameColor}-400 border-${currentGameColor}-500/20 pl-2 pr-3 flex items-center gap-2 transition-all duration-500`}>
                  {(() => {
                    const gameId = activeAdapter?.id?.toLowerCase() || currentlyPlaying?.gameCode;
                    const gameLabel = activeAdapter?.name || currentlyPlaying?.gameName;
                    const icon = GAME_ICONS[gameId];

                    return (
                      <>
                        {icon ? (
                          <img src={icon} alt={gameLabel} className="w-5 h-5 object-contain" />
                        ) : (
                          <Gamepad2 className="w-4 h-4" />
                        )}
                        <span className="font-medium">{gameLabel}</span>
                      </>
                    );
                  })()}
                </Badge>
              )}

              {isLiveTelemetryConnected && liveTelemetryData?.sample && (
                <div className="flex items-center gap-2 h-9">
                  <Dialog open={showTelemetryMonitor} onOpenChange={setShowTelemetryMonitor}>
                    <DialogTrigger asChild>
                      <Badge
                        className="h-9 bg-green-500/20 text-green-400 border-green-500/30 px-3 flex items-center font-mono cursor-pointer hover:bg-green-500/30 transition-colors"
                      >
                        <Activity className="w-3 h-3 mr-1" />
                        LIVE: {(liveTelemetryData.sample?.speed || 0).toFixed(0)} km/h
                      </Badge>
                    </DialogTrigger>
                    <DialogContent className="max-w-6xl bg-black border-white/10 p-0 overflow-hidden">
                      <div className="h-[700px]">
                        <TelemetryMonitor />
                      </div>
                    </DialogContent>
                  </Dialog>

                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 text-white/70 hover:text-emerald-400 hover:bg-emerald-400/10 border border-white/10"
                    onClick={() => window.electronAPI.invoke('window:open-popout', { type: 'telemetry', options: { alwaysOnTop: true } })}
                    title="Pop-out Telemetry Monitor"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </Button>

                  {/* AI Target Badges - Wrapped in flex/h-9 container if needed, or individually sized */}
                  {aiTarget?.target?.mostLikely && (
                    <>
                      <Badge className="h-9 flex items-center bg-purple-500/20 text-purple-400 border-purple-500/30 px-3 font-mono">
                        <Brain className="w-3 h-3 mr-1" />
                        AI TARGET: {aiTarget.target.mostLikely}
                      </Badge>

                      <Badge className={`h-9 flex items-center px-3 font-mono ${aiDelta <= 0 ? 'bg-green-500/20 text-green-400 border-green-500/30' : 'bg-rose-500/20 text-rose-400 border-rose-500/30'}`}>
                        <Zap className="w-3 h-3 mr-1" />
                        AI DELTA: {aiDelta !== null ? (aiDelta > 0 ? '+' : '') + aiDelta.toFixed(3) : '--'}
                      </Badge>
                    </>
                  )}

                  {aiTarget?.isAnalyzing && (
                    <Badge className="h-9 flex items-center bg-amber-500/20 text-amber-400 border-amber-500/30 px-3 animate-pulse">
                      <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                      ORACLE ANALYZING...
                    </Badge>
                  )}
                </div>
              )}

              <div className="h-9 flex items-center">
                <DriverRatingPlate
                  score={driverScore}
                  gameCode={currentlyPlaying?.gameCode || currentSession?.game}
                  onClick={() => setShowDriverLogbook(true)}
                  className="h-9"
                />
              </div>

              <Badge
                className="h-9 flex items-center px-3"
                style={{
                  backgroundColor: `rgba(var(--game-color-rgb), 0.2)`,
                  color: `var(--game-color)`,
                  borderColor: `rgba(var(--game-color-rgb), 0.3)`,
                  border: '1px solid'
                }}
              >
                <Zap className="w-3 h-3 mr-1" />
                {sessions.length} Sessions
              </Badge>
            </div>
          </div>
        </div>

        {/* AI Delta Progress Bar (Oracle Guidance) */}
        {aiTarget?.target?.mostLikely && isLiveTelemetryConnected && (
          <div className="w-full h-1 bg-white/5 overflow-hidden flex">
            {/* Split bar: Red (Slow), Amber (Near), Green (Beating AI) */}
            <div
              className={`h-full transition-all duration-300 ${aiDelta === null ? 'w-0' :
                aiDelta > 1.0 ? 'bg-rose-600 w-full' :
                  aiDelta > 0 ? 'bg-amber-500 w-[70%]' :
                    'bg-emerald-500 w-[40%]'
                }`}
              style={{
                width: aiDelta === null ? '0%' :
                  aiDelta > 2 ? '100%' :
                    aiDelta < -2 ? '10%' :
                      `${Math.min(100, Math.max(5, 50 + (aiDelta * 20)))}%`
              }}
            />
          </div>
        )}
      </div>

      {/* 🏎️ Sovereign Live Session Placeholder (Action happens in Sovereign Workspace) */}
      <div className="w-full px-6 pt-4">
        <div className="flex flex-col items-center justify-center p-8 bg-white/5 border border-white/10 rounded-xl relative overflow-hidden group">
          {/* Dynamic Glow */}
          <div className="absolute inset-0 bg-game-color/5 opacity-0 group-hover:opacity-100 transition-opacity duration-1000"></div>

          <div className="flex items-center gap-4 relative">
            <div className={`p-3 bg-black/50 border border-white/10 rounded-2xl ${state.isConnected ? 'shadow-[0_0_15px_rgba(var(--game-color-rgb),0.3)]' : ''}`}>
              <Activity className={`w-6 h-6 ${state.isConnected ? 'text-game-color animate-pulse' : 'text-white/20'}`} />
            </div>
            <div>
              <h3 className="text-sm font-black text-white uppercase tracking-[0.2em]">
                {state.isConnected ? 'Sovereign Stream Active' : 'Cathedral Silent'}
              </h3>
              <p className="text-[10px] text-white/40 uppercase font-bold tracking-widest mt-1">
                {state.isConnected
                  ? `Telemetry pulse detected from ${activeGameId.toUpperCase()}`
                  : 'Awaiting telemetry pulse to bridge the Golden Path'}
              </p>
            </div>
            {state.isConnected && (
              <Button
                onClick={() => navigate(`/Sovereign/${activeGameId}`)}
                className="ml-6 bg-game-color hover:bg-game-color/80 text-white font-black px-6 rounded-xl"
              >
                ENTER WORKSPACE
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="w-full px-6 py-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 scrollbar-thin scrollbar-thumb-zinc-700">
            <TabsList className={`bg-white/5/50 border border-white/10 p-0.5 sm:p-1 inline-flex w-auto min-w-full border-${currentGameColor}-500/10`}>
              <TabsTrigger
                value="telemetry"
                className={`data-[state=active]:bg-${currentGameColor}-500/20 data-[state=active]:text-${currentGameColor}-400 flex items-center gap-1 text-[10px] sm:text-xs px-1.5 sm:px-2.5 py-1 sm:py-1.5 whitespace-nowrap`}
              >
                <Activity className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="hidden xl:inline">Telemetry</span>
              </TabsTrigger>
              <TabsTrigger
                value="analyze"
                className={`data-[state=active]:bg-${currentGameColor}-500/20 data-[state=active]:text-${currentGameColor}-400 flex items-center gap-1 text-[10px] sm:text-xs px-1.5 sm:px-2.5 py-1 sm:py-1.5 whitespace-nowrap`}
              >
                <Gauge className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="hidden lg:inline">Analyze</span>
              </TabsTrigger>
              <TabsTrigger
                value="automation"
                className={`data-[state=active]:bg-${currentGameColor}-500/20 data-[state=active]:text-${currentGameColor}-400 flex items-center gap-1 text-[10px] sm:text-xs px-1.5 sm:px-2.5 py-1 sm:py-1.5 whitespace-nowrap`}
              >
                <Zap className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="hidden lg:inline">Automation</span>
              </TabsTrigger>
              <TabsTrigger
                value="strategy"
                className={`data-[state=active]:bg-${currentGameColor}-500/20 data-[state=active]:text-${currentGameColor}-400 flex items-center gap-1 text-[10px] sm:text-xs px-1.5 sm:px-2.5 py-1 sm:py-1.5 whitespace-nowrap`}
              >
                <Brain className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="hidden lg:inline">Strategy</span>
              </TabsTrigger>
              <TabsTrigger
                value="prediction"
                className={`data-[state=active]:bg-${currentGameColor}-500/20 data-[state=active]:text-${currentGameColor}-400 flex items-center gap-1 text-[10px] sm:text-xs px-1.5 sm:px-2.5 py-1 sm:py-1.5 whitespace-nowrap`}
              >
                <Brain className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="hidden xl:inline">AI Prediction</span>
              </TabsTrigger>
              <TabsTrigger
                value="progression"
                className={`data-[state=active]:bg-${currentGameColor}-500/20 data-[state=active]:text-${currentGameColor}-400 flex items-center gap-1 text-[10px] sm:text-xs px-1.5 sm:px-2.5 py-1 sm:py-1.5 whitespace-nowrap`}
              >
                <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden xl:inline">Progression</span>
              </TabsTrigger>
              <TabsTrigger
                value="coach"
                className={`data-[state=active]:bg-${currentGameColor}-500/20 data-[state=active]:text-${currentGameColor}-400 flex items-center gap-1 text-[10px] sm:text-xs px-1.5 sm:px-2.5 py-1 sm:py-1.5 whitespace-nowrap`}
              >
                <MessageSquare className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="hidden xl:inline">AI Coach</span>
              </TabsTrigger>
              <TabsTrigger
                value="library"
                className={`data-[state=active]:bg-${currentGameColor}-500/20 data-[state=active]:text-${currentGameColor}-400 flex items-center gap-1 text-[10px] sm:text-xs px-1.5 sm:px-2.5 py-1 sm:py-1.5 whitespace-nowrap`}
              >
                <GraduationCap className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="hidden xl:inline">Academy</span>
              </TabsTrigger>
              <TabsTrigger
                value="history"
                className={`data-[state=active]:bg-${currentGameColor}-500/20 data-[state=active]:text-${currentGameColor}-400 flex items-center gap-1 text-[10px] sm:text-xs px-1.5 sm:px-2.5 py-1 sm:py-1.5 whitespace-nowrap`}
              >
                <History className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="hidden lg:inline">Setups</span>
              </TabsTrigger>
              <TabsTrigger
                value="session_history"
                className={`data-[state=active]:bg-${currentGameColor}-500/20 data-[state=active]:text-${currentGameColor}-400 flex items-center gap-1 text-[10px] sm:text-xs px-1.5 sm:px-2.5 py-1 sm:py-1.5 whitespace-nowrap`}
              >
                <Activity className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="hidden lg:inline">Cathedral Log</span>
              </TabsTrigger>
              <TabsTrigger
                value="workspace"
                className={`data-[state=active]:bg-${currentGameColor}-500/20 data-[state=active]:text-${currentGameColor}-400 flex items-center gap-1 text-[10px] sm:text-xs px-1.5 sm:px-2.5 py-1 sm:py-1.5 whitespace-nowrap`}
              >
                <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden xl:inline">Workspace</span>
              </TabsTrigger>
              <TabsTrigger
                value="achievements"
                className={`data-[state=active]:bg-${currentGameColor}-500/20 data-[state=active]:text-${currentGameColor}-400 flex items-center gap-1 text-[10px] sm:text-xs px-1.5 sm:px-2.5 py-1 sm:py-1.5 whitespace-nowrap`}
              >
                <GraduationCap className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="hidden lg:inline">Achievements</span>
              </TabsTrigger>
              <TabsTrigger
                value="compare"
                className={`data-[state=active]:bg-${currentGameColor}-500/20 data-[state=active]:text-${currentGameColor}-400 flex items-center gap-1 text-[10px] sm:text-xs px-1.5 sm:px-2.5 py-1 sm:py-1.5 whitespace-nowrap`}
              >
                <ArrowLeftRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="hidden xl:inline">Compare</span>
              </TabsTrigger>
              <TabsTrigger
                value="leaderboard"
                className={`data-[state=active]:bg-${currentGameColor}-500/20 data-[state=active]:text-${currentGameColor}-400 flex items-center gap-1 text-[10px] sm:text-xs px-1.5 sm:px-2.5 py-1 sm:py-1.5 whitespace-nowrap`}
              >
                <Trophy className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="hidden lg:inline">Leaderboard</span>
              </TabsTrigger>
              <TabsTrigger
                value="steam"
                className={`data-[state=active]:bg-${currentGameColor}-500/20 data-[state=active]:text-${currentGameColor}-400 flex items-center gap-1 text-[10px] sm:text-xs px-1.5 sm:px-2.5 py-1 sm:py-1.5 whitespace-nowrap`}
              >
                <Gamepad2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="hidden lg:inline">Steam</span>
              </TabsTrigger>
              <TabsTrigger
                value="community"
                className={`data-[state=active]:bg-${currentGameColor}-500/20 data-[state=active]:text-${currentGameColor}-400 flex items-center gap-1 text-[10px] sm:text-xs px-1.5 sm:px-2.5 py-1 sm:py-1.5 whitespace-nowrap`}
              >
                <Users className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="hidden lg:inline">Community</span>
              </TabsTrigger>
              <TabsTrigger
                value="reference"
                className={`data-[state=active]:bg-${currentGameColor}-500/20 data-[state=active]:text-${currentGameColor}-400 flex items-center gap-1 text-[10px] sm:text-xs px-1.5 sm:px-2.5 py-1 sm:py-1.5 whitespace-nowrap`}
              >
                <BookOpen className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="hidden xl:inline">Reference</span>
              </TabsTrigger>
              <TabsTrigger
                value="overlay"
                className={`data-[state=active]:bg-${currentGameColor}-500/20 data-[state=active]:text-${currentGameColor}-400 flex items-center gap-1 text-[10px] sm:text-xs px-1.5 sm:px-2.5 py-1 sm:py-1.5 whitespace-nowrap`}
              >
                <Gamepad2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="hidden xl:inline">Overlay</span>
              </TabsTrigger>
              <TabsTrigger
                value="settings"
                className={`data-[state=active]:bg-${currentGameColor}-500/20 data-[state=active]:text-${currentGameColor}-400 flex items-center gap-1 text-[10px] sm:text-xs px-1.5 sm:px-2.5 py-1 sm:py-1.5 whitespace-nowrap`}
              >
                <Settings className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="hidden lg:inline">Settings</span>
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="progression" className="space-y-6 mt-0">
            <ProgressionDashboard />
          </TabsContent>

          <TabsContent value="telemetry" className="space-y-6 mt-0">
            <TelemetryTabContent
              activeAdapter={activeAdapter}
              currentlyPlaying={currentlyPlaying}
              setIsLiveTelemetryConnected={setIsLiveTelemetryConnected}
            />
          </TabsContent>

          <TabsContent value="analyze" className="space-y-6 mt-0">
            {/* Backend Status & Replay Sync - Side by Side */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <BackendStatus />
              <ReplaySyncPanel
                currentSessionId={currentSession?.sessionId}
                onLoad={(data) => {
                  if (data?.sessionId) {
                    setCurrentSession((prev) => ({ ...(prev || {}), sessionId: data.sessionId }));
                  }
                  toast.success('Replay context loaded');
                }}
              />
            </div>

            {/* ACTIVE SESSION FORM - WRAPPER FOR SANDWICH LAYOUT */}
            <div className="space-y-6">
              {currentlyPlaying && (
                <Card className="bg-game-color-10 border-game-color-30 backdrop-blur">
                  <CardContent className="py-3">
                    <div className="flex items-center gap-3">
                      <Gamepad2 className="w-5 h-5 text-game-color flex-shrink-0" />
                      <div className="flex-1">
                        <p className="text-white text-sm font-medium">
                          {currentlyPlaying.gameName} detected
                        </p>
                        <p className="text-white/80 text-xs mt-0.5">
                          Game auto-selected • Telemetry ready
                        </p>
                      </div>
                      <Sparkles className="w-4 h-4 text-game-color" />
                    </div>
                  </CardContent>
                </Card>
              )}

              <SetupForm
                onSubmit={handleAnalyze}
                isLoading={isAnalyzing}
                autoSelectedGame={currentlyPlaying?.gameCode}
              >
                {/* Dashboard Overview - Injected as children for sandwich look */}
                {!currentAdvice && (
                  <div className="space-y-4 my-6">
                    {/* ROW 1: Conditions & Stats (Equalized Height) */}
                    <div className="flex flex-col lg:flex-row gap-4 items-stretch">
                      <TrackConditionsPanel compact className="flex-1" />
                      <StatsOverview
                        sessions={sessions}
                        personalBests={0}
                        totalLaps={sessions.length * 15}
                        onStatClick={(target) => setActiveTab(target)}
                        onOpenLogbook={() => setShowDriverLogbook(true)}
                        className="flex-1"
                      />
                    </div>

                    {/* ROW 2: Subjects & Quick Actions (Equalized Height) */}
                    <div className="flex flex-col lg:flex-row gap-4 items-stretch">
                      <SetupSubjectsPanel compact className="flex-1" />
                      <QuickActions onAction={(target) => setActiveTab(target)} className="flex-1" />
                    </div>

                    {/* ROW 3: Goals/Telemetry/Save & Recent Activity */}
                    <div className="flex flex-col lg:flex-row gap-4 items-stretch">
                      <div className="flex-1 flex flex-col gap-4">
                        <div className="flex-1">
                          <CoachingGoalsPanel compact />
                        </div>
                        <div className="flex-1">
                          <TelemetryUpload
                            compact
                            setupSessionId={currentSession?.id}
                            onUploadComplete={(telemetry) => {
                              setCurrentTelemetry(telemetry);
                              queryClient.invalidateQueries({ queryKey: ['setupSessions'] });
                            }}
                          />
                        </div>
                        <div className="flex-1">
                          <SavedWorkPanel compact />
                        </div>
                      </div>

                      <div className="flex-1 overflow-hidden">
                        <RecentActivity sessions={sessions} className="h-full" />
                      </div>
                    </div>
                  </div>
                )}
              </SetupForm>
            </div>

            {/* Supporting Components */}
            <div className="space-y-6">
              <RigProfile />
              <MultiSimRouter
                currentGame={currentlyPlaying}
                setupSessionId={currentSession?.id}
                onAnalyze={handleAnalyze}
              />

              <TelemetryHealthPanel />

              {activeGameId === 'acevo' && (
                <AceStaticPanel />
              )}


              {currentTelemetry && (
                <>
                  <AITelemetryInsights
                    telemetryData={currentTelemetry.parsed_data}
                    statistics={currentTelemetry.statistics}
                    trackName={currentTelemetry.track_name || currentSession?.track_name}
                    carName={currentTelemetry.car_name || currentSession?.car_name}
                    game={currentSession?.game}
                  />
                  <TelemetryCharts
                    telemetryData={currentTelemetry.parsed_data}
                    statistics={currentTelemetry.statistics}
                  />
                  {currentCoaching && (
                    <CoachingProgressAnalyzer
                      currentTelemetry={currentTelemetry}
                      coachingAdvice={currentCoaching}
                      sessionId={currentSession?.id}
                    />
                  )}
                </>
              )}
            </div>
          </TabsContent>

          <TabsContent value="automation" className="space-y-6 mt-0">
            <RitualConsole />
          </TabsContent>

          <TabsContent value="strategy" className="space-y-6 mt-0">
            <StrategyPanel />
          </TabsContent>

          <TabsContent value="achievements" className="mt-0">
            <Achievements />
          </TabsContent>

          <TabsContent value="workspace" className="space-y-6 mt-0">
            <div className="flex flex-col gap-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-black text-white italic tracking-tighter">SOVEREIGN WORKSPACE</h2>
                  <p className="text-xs text-white/30 uppercase font-bold tracking-[0.2em] mt-1">Real‑Time Precision Telemetry Ingestion</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge className="bg-amber-600/10 text-amber-500 border-amber-600/20 px-2 py-0.5 font-mono text-[10px]">60HZ INPUT</Badge>
                  <Badge className="bg-white/5 text-white/60 border-white/10 px-2 py-0.5 font-mono text-[10px]">ULTRA‑LOW LATENCY</Badge>
                </div>
              </div>
              <div className="p-12 border-2 border-dashed border-white/5 rounded-3xl flex flex-col items-center justify-center opacity-40">
                <LayoutDashboard className="w-12 h-12 mb-4" />
                <h3 className="text-xl font-black uppercase tracking-widest">Workspace Context Restricted</h3>
                <p className="text-xs font-bold uppercase tracking-widest mt-2">Enter Sovereign Workspace for full telemetry instrumentation</p>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="history" className="mt-0">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-1 space-y-4">
                <SetupHistory
                  sessions={sessions}
                  onSelect={handleSelectSession}
                  onDelete={(id) => deleteSessionMutation.mutate(id)}
                  selectedId={currentSession?.id}
                />

                {!currentAdvice && (
                  <div className="h-64 flex items-center justify-center border border-dashed border-white/10 rounded-xl bg-white/5/20">
                    <div className="text-center">
                      <History className="w-12 h-12 text-white/30 mx-auto mb-3" />
                      <p className="text-white/60">Select a session to view its advice</p>
                    </div>
                  </div>
                )}

                <BackendStatus />
              </div>
              <div className="lg:col-span-1 space-y-4">
                <DNAChart dna={driverDNA} sessions={sessions} className="mb-4" />

                <CornerMasteryHeatmap
                  sectorDNA={sectorDNA}
                  trackMastery={trackMastery}
                  sectorTrends={sectorTrends}
                  className="mb-4 bg-black/20 border-white/10/30 shadow-inner"
                />

                <EliteChallengeLadder
                  sessions={sessions}
                  activeGame={activeAdapter?.id?.toLowerCase() || currentlyPlaying?.gameCode || currentSession?.game}
                />

                {isLiveTelemetryConnected && (
                  <Card className="bg-white/5/50 border-white/10 overflow-hidden">
                    <CardContent className="p-0">
                      <TrackMap
                        className="h-[300px]"
                        coordinates={referenceLayout || []}
                        currentPos={livePlayerPos}
                      />
                    </CardContent>
                  </Card>
                )}

                <LiveCoachMonitor
                  liveTelemetryData={liveTelemetryData}
                  isConnected={isLiveTelemetryConnected}
                  sessionId={currentSession?.id}
                  steamId={localStorage.getItem('ddre_steam_id')}
                  driverDNA={driverDNA}
                  aiDelta={aiDelta}
                  aiTarget={aiTarget}
                />
              </div>
              <div className="lg:col-span-1 space-y-6">
                {currentAdvice ? (
                  <>
                    {currentCoaching && (
                      <DriverCoaching
                        coaching={currentCoaching}
                        session={currentSession}
                      />
                    )}
                    {currentSession?.setup_configurations?.length > 0 && (
                      <SetupConfiguration
                        configurations={currentSession.setup_configurations}
                        game={currentSession.game}
                        sessionId={currentSession?.id}
                        trackName={currentSession.track_name}
                        carName={currentSession.car_name}
                      />
                    )}
                    <SetupAdvice
                      advice={currentAdvice}
                      session={currentSession}
                      voiceId={voiceId}
                      onShare={handleShare}
                    />
                  </>
                ) : (
                  <QuickActions onAction={(target) => setActiveTab(target)} />
                )}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="community" className="mt-0">
            <CommunitySetups
              sessions={communitySetups}
              onView={handleSelectSession}
            />
          </TabsContent>

          <TabsContent value="compare" className="mt-0">
            <CompareSetups sessions={sessions} />
          </TabsContent>

          <TabsContent value="prediction" className="mt-0">
            <PerformancePrediction />
          </TabsContent>

          <TabsContent value="coach" className="mt-0">
            <CoachingChatbot
              currentSession={currentSession}
              currentTelemetry={currentTelemetry}
              sessions={sessions}
              onTokenUpdate={(tokens) => setSessionTokens(prev => prev + tokens)}
            />
          </TabsContent>

          <TabsContent value="session_history" className="mt-0">
            <SessionHistory />
          </TabsContent>

          <TabsContent value="leaderboard" className="mt-0">
            <LeaderboardPage />
          </TabsContent>

          <TabsContent value="steam" className="mt-0">
            <div className="space-y-6">
              <SteamDiagnostics />
              <SteamProfile />
            </div>
          </TabsContent>

          <TabsContent value="reference" className="mt-0">
            <QuickReference />
          </TabsContent>

          <TabsContent value="library" className="mt-0">
            <Library onTabChange={setActiveTab} />
          </TabsContent>

          <TabsContent value="overlay" className="mt-0">
            <TelemetryOverlayConfig />
          </TabsContent>

          <TabsContent value="settings" className="mt-0">
            <div className="space-y-6">
              {/* Auth Providers - Side by Side */}
              <div className="grid grid-cols-2 gap-4">
                <SteamSettings />
                <IRacingSettings />
              </div>
              <DiscordSettings />
              <ColorCustomization />
              <SetupCorrelationEngine />
              <BinaryAnalyzer />
              <AudioDeviceSettings />
              <ASRSettings />
              <LLMSettings />
              <DriverDNAConfig />
              <TTSSettings onSave={handleSaveVoice} initialVoiceId={voiceId} />
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Setup Advice Modal */}
      <SetupAdviceModal
        isOpen={showAdviceModal}
        onClose={() => setShowAdviceModal(false)}
        advice={currentAdvice}
        coaching={currentCoaching}
        session={currentSession}
        analysisMode={lastAnalysisMode}
        voiceId={voiceId}
        onShare={handleShare}
      />

      {/* Token Counter - Fixed Bottom Right */}
      {sessionTokens > 0 && (
        <div className="fixed bottom-6 right-6 z-50">
          <TokenCounter sessionTokens={sessionTokens} />
        </div>
      )}

      {/* Global Token Counter in Footer */}
      {sessionTokens > 0 && (
        <div className="border-t border-white/10 bg-white/5/50 backdrop-blur mt-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
            <div className="flex items-center justify-center">
              <TokenCounter sessionTokens={sessionTokens} />
            </div>
          </div>
        </div>
      )}

      {/* Driver Logbook Modal */}
      <DriverLogbook
        isOpen={showDriverLogbook}
        onClose={() => setShowDriverLogbook(false)}
        sessions={sessions}
        activeGame={activeAdapter?.id?.toLowerCase() || currentlyPlaying?.gameCode || currentSession?.game}
      />
    </div>
  );
}