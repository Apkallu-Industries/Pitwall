import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Brain,
  Download,
  Play,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ExternalLink,
  ChevronRight,
  Monitor,
  Cpu,
  Bot
} from 'lucide-react';
import { Button } from "@core/components/ui/button";
import { Progress } from "@core/components/ui/progress";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@core/components/ui/dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";

const PHASES = {
  WELCOME: 'welcome',
  INSTALL_CHECK: 'install_check',
  LAUNCHING: 'launching',
  MODEL_CHECK: 'model_check',
  NO_MODELS: 'no_models',
  LOADING: 'loading',
  TESTING: 'testing',
  SUCCESS: 'success',
  ERROR: 'error'
};

export default function OnboardingWizard({ isOpen, onComplete, onCancel }) {
  const [phase, setPhase] = useState(PHASES.WELCOME);
  const [status, setStatus] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);

  // Phase 0: Initial Environment Check
  useEffect(() => {
    if (isOpen && phase === PHASES.WELCOME) {
      checkEnvironment();
    }
  }, [isOpen]);

  const checkEnvironment = async () => {
    if (!window.electronAPI?.invoke) return;
    try {
      const result = await window.electronAPI.invoke('onboarding:getStatus');
      if (result.success) {
        setStatus(result);
      }
    } catch (e) {
      console.error('Environment check failed:', e);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const check = await window.electronAPI.invoke('onboarding:getStatus');
      setStatus(check);
      if (check.recommendedModel) {
        setPhase(PHASES.TESTING);
        handleTest(check.recommendedModel);
      }
    } finally {
      setTimeout(() => setIsRefreshing(false), 500);
    }
  };

  const nextPhase = async () => {
    switch (phase) {
      case PHASES.WELCOME:
        if (!status?.installed) {
          setPhase(PHASES.INSTALL_CHECK);
        } else if (!status?.running) {
          setPhase(PHASES.LAUNCHING);
          handleLaunch();
        } else {
          setPhase(PHASES.MODEL_CHECK);
          handleModelCheck();
        }
        break;

      case PHASES.INSTALL_CHECK:
        setPhase(PHASES.LOADING);
        const check = await window.electronAPI.invoke('onboarding:getStatus');
        if (check.installed) {
          setStatus(check);
          if (check.running) {
            setPhase(PHASES.MODEL_CHECK);
            handleModelCheck(check);
          } else {
            setPhase(PHASES.LAUNCHING);
            handleLaunch();
          }
        } else {
          setPhase(PHASES.INSTALL_CHECK);
          setError("We still can't find LM Studio. Please ensure you ran the installer.");
        }
        break;

      case PHASES.SUCCESS:
        onComplete(status?.recommendedModel);
        break;

      default:
        break;
    }
  };

  const handleLaunch = async () => {
    try {
      const result = await window.electronAPI.invoke('onboarding:launchLMStudio');
      if (result.success) {
        let attempts = 0;
        const interval = setInterval(async () => {
          attempts++;
          const check = await window.electronAPI.invoke('onboarding:getStatus');
          if (check.apiOnline) {
            clearInterval(interval);
            setStatus(check);
            setPhase(PHASES.MODEL_CHECK);
            handleModelCheck(check);
          } else if (attempts > 30) {
            clearInterval(interval);
            setError('LM Studio started but API is not responding. Please ensure "Local Server" is enabled in LM Studio.');
            setPhase(PHASES.ERROR);
          }
        }, 1000);
      } else {
        setError(result.error || 'Failed to launch LM Studio.');
        setPhase(PHASES.ERROR);
      }
    } catch (e) {
      setError(e.message);
      setPhase(PHASES.ERROR);
    }
  };

  const handleModelCheck = async (currentStatus = status) => {
    if (currentStatus?.recommendedModel) {
      setPhase(PHASES.TESTING);
      handleTest(currentStatus.recommendedModel);
    } else {
      setPhase(PHASES.NO_MODELS);
    }
  };

  const handleTest = async (modelId) => {
    try {
      const result = await window.electronAPI.invoke('onboarding:testAI', modelId);
      if (result.success) {
        setPhase(PHASES.SUCCESS);
      } else {
        setError(result.error || 'The AI engine failed the connectivity test. This usually means a model is present but not loaded/active in LM Studio.');
        setPhase(PHASES.ERROR);
      }
    } catch (e) {
      setError(e.message);
      setPhase(PHASES.ERROR);
    }
  };

  const renderPhase = () => {
    switch (phase) {
      case PHASES.WELCOME:
        return (
          <div className="space-y-6 text-center">
            <div className="mx-auto w-20 h-20 bg-cyan-500/10 rounded-full flex items-center justify-center border border-cyan-500/20">
              <Brain className="w-10 h-10 text-cyan-400" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-black uppercase tracking-tight">Setting up your AI engine</h2>
              <p className="text-white/60 text-sm leading-relaxed max-w-sm mx-auto">
                DDRE uses a small companion app to power its coaching and intelligence.
                We'll set everything up automatically. You don't need to know anything about AI.
              </p>
            </div>
            <Button
              onClick={nextPhase}
              className="w-full h-12 bg-cyan-500 hover:bg-cyan-400 text-black font-black uppercase text-xs tracking-widest shadow-lg shadow-cyan-500/20"
            >
              Start Setup
            </Button>
          </div>
        );

      case PHASES.INSTALL_CHECK:
        return (
          <div className="space-y-6">
            <div className="flex items-center gap-4 p-4 bg-white/5 rounded-xl border border-white/10">
              <div className="p-3 bg-white/5 rounded-lg">
                <Download className="w-6 h-6 text-white/40" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-black uppercase">LM Studio Missing</p>
                <p className="text-xs text-white/40 uppercase">We need this free companion app to run the AI locally.</p>
              </div>
            </div>
            <div className="space-y-4">
              <div className="space-y-3">
                {[
                  { label: "Download LM Studio", action: () => window.electronAPI.invoke('shell:openExternal', 'https://lmstudio.ai/') },
                  { label: "Run the Installer", sub: "Standard installation" },
                  { label: "Click Continue when finished", sub: "We'll detect it automatically" }
                ].map((step, i) => (
                  <div key={i} className="flex items-start gap-3 group">
                    <div className="w-6 h-6 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-[10px] font-black text-white/40">
                      {i + 1}
                    </div>
                    <div className="flex-1">
                      <p className="text-xs font-black uppercase mt-1 group-hover:text-cyan-400 transition-colors">
                        {step.label}
                        {step.action && <ExternalLink onClick={step.action} className="w-3 h-3 inline-block ml-2 cursor-pointer opacity-50 hover:opacity-100" />}
                      </p>
                      {step.sub && <p className="text-[10px] text-white/40 uppercase">{step.sub}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <Button onClick={nextPhase} className="w-full bg-white/10 hover:bg-white/20 border-white/10 text-white font-black uppercase text-xs">
              Check Installation
            </Button>
          </div>
        );

      case PHASES.LAUNCHING:
      case PHASES.LOADING:
      case PHASES.TESTING:
        return (
          <div className="space-y-8 text-center py-8">
            <div className="relative mx-auto w-24 h-24">
              <div className="absolute inset-0 border-4 border-cyan-500/10 rounded-full" />
              <div className="absolute inset-0 border-4 border-cyan-500 rounded-full border-t-transparent animate-spin" />
              <div className="absolute inset-0 flex items-center justify-center">
                <Bot className="w-8 h-8 text-cyan-400 animate-pulse" />
              </div>
            </div>
            <div className="space-y-2">
              <h3 className="text-lg font-black uppercase">
                {phase === PHASES.LAUNCHING && "Starting AI Engine..."}
                {phase === PHASES.LOADING && "Preparing AI Brain..."}
                {phase === PHASES.TESTING && "Verifying Intelligence..."}
              </h3>
              <p className="text-[10px] text-white/40 uppercase tracking-widest font-black">
                {phase === PHASES.LAUNCHING && "Connecting to local port 1234"}
                {phase === PHASES.LOADING && "Optimizing model for your CPU/GPU"}
                {phase === PHASES.TESTING && "Handshaking with LM Studio"}
              </p>
            </div>
          </div>
        );

      case PHASES.NO_MODELS:
        const discoveredOnDisk = status?.rawModelsCount > 0;
        return (
          <div className="space-y-6">
            <div className={`flex items-center gap-4 p-4 ${discoveredOnDisk ? 'bg-cyan-500/10 border-cyan-500/20' : 'bg-yellow-500/10 border-yellow-500/20'} rounded-xl border`}>
              <div className={`p-3 ${discoveredOnDisk ? 'bg-cyan-500/10' : 'bg-yellow-500/10'} rounded-lg`}>
                {discoveredOnDisk ? <Brain className="w-6 h-6 text-cyan-400" /> : <Cpu className="w-6 h-6 text-yellow-500" />}
              </div>
              <div className="space-y-1">
                <p className={`text-sm font-black uppercase ${discoveredOnDisk ? 'text-cyan-400' : 'text-yellow-500'}`}>
                  {discoveredOnDisk ? "Models Found on Disk" : "No Models Active"}
                </p>
                <p className="text-xs text-white/40 uppercase">
                  {discoveredOnDisk
                    ? `We see ${status.rawModelsCount} models downloaded, but none are active.`
                    : "LM Studio is running, but no AI model is loaded."}
                </p>
              </div>
            </div>
            <div className="space-y-4 text-left">
              <div className="space-y-3">
                {[
                  { label: "Switch to LM Studio", sub: "Alt-Tab to the LM Studio app" },
                  { label: discoveredOnDisk ? "Load an existing model" : "Download a Model", sub: "Click the 'AI Chat' icon and select a model" },
                  { label: "Enable the Server", sub: "Ensure the local server (Port 1234) is 'Started'" }
                ].map((step, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <div className="w-5 h-5 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-[10px] font-black text-white/40">
                      {i + 1}
                    </div>
                    <div>
                      <p className="text-xs font-black uppercase">{step.label}</p>
                      <p className="text-[10px] text-white/40 uppercase">{step.sub}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <Button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="w-full bg-cyan-500 hover:bg-cyan-400 text-black font-black uppercase text-xs tracking-widest disabled:opacity-50"
            >
              {isRefreshing ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Play className="w-4 h-4 mr-2" />}
              Re-check Status
            </Button>
          </div>
        );

      case PHASES.SUCCESS:
        return (
          <div className="space-y-6 text-center">
            <div className="mx-auto w-20 h-20 bg-green-500/10 rounded-full flex items-center justify-center border border-green-500/20">
              <CheckCircle2 className="w-10 h-10 text-green-400" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-black uppercase tracking-tight">AI Engine Ready</h2>
              <p className="text-white/60 text-sm leading-relaxed max-w-sm mx-auto">
                DDRE can now think locally on your PC.
                You're all set — enjoy the drive.
              </p>
            </div>
            <Button
              onClick={nextPhase}
              className="w-full h-12 bg-green-600 hover:bg-green-500 text-white font-black uppercase text-xs tracking-widest shadow-lg shadow-green-500/20"
            >
              Continue to DDRE
            </Button>
          </div>
        );

      case PHASES.ERROR:
        return (
          <div className="space-y-6 text-center">
            <div className="mx-auto w-20 h-20 bg-red-500/10 rounded-full flex items-center justify-center border border-red-500/20">
              <AlertCircle className="w-10 h-10 text-red-500" />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-black uppercase tracking-tight text-red-400">Setup Failed</h2>
              <p className="text-white/60 text-xs leading-relaxed max-w-sm mx-auto">
                {error || "An unexpected error occurred during setup."}
              </p>
            </div>
            <div className="space-y-2">
              <Button
                onClick={() => setPhase(PHASES.WELCOME)}
                className="w-full bg-white/5 hover:bg-white/10 border-white/10 text-white font-black uppercase text-xs"
              >
                Retry Automatically
              </Button>
              <Button
                variant="link"
                onClick={() => window.electronAPI.invoke('shell:openExternal', 'https://github.com/BlackNet-System/DDRE/wiki/AI-Setup')}
                className="w-full text-[10px] text-white/40 uppercase font-black"
              >
                Manual Setup Instructions
              </Button>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onCancel()}>
      <DialogContent className="max-w-md bg-zinc-950 border-white/10 p-8 overflow-hidden shadow-2xl">
        <VisuallyHidden>
          <DialogTitle>AI Onboarding Wizard</DialogTitle>
          <DialogDescription>
            Step-by-step setup for LM Studio and local AI coaching.
          </DialogDescription>
        </VisuallyHidden>
        <AnimatePresence mode="wait">
          <motion.div
            key={phase}
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {renderPhase()}
          </motion.div>
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  );
}
