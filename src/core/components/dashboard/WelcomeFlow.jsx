import React, { useState, useEffect } from 'react';
import { Card, CardContent } from "@core/components/ui/card";
import { Button } from "@core/components/ui/button";
import { motion, AnimatePresence } from 'framer-motion';
import { Wrench, Trophy, TrendingUp, Zap, ChevronRight, X } from 'lucide-react';

export default function WelcomeFlow({ onComplete }) {
  const [step, setStep] = useState(0);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const hasSeenWelcome = localStorage.getItem('ddre_welcome_seen');
    if (!hasSeenWelcome) {
      setShow(true);
    }
  }, []);

  const steps = [
    {
      icon: Wrench,
      color: 'rose',
      title: 'Welcome to DDRE',
      description: 'Your AI-powered race engineer for setup optimization and driver coaching across all major sims.'
    },
    {
      icon: Trophy,
      color: 'amber',
      title: 'Compete on Leaderboards',
      description: 'Upload telemetry to compete globally. Track your progress and compare with the fastest drivers.'
    },
    {
      icon: TrendingUp,
      color: 'cyan',
      title: 'Track Your Progress',
      description: 'AI analyzes your telemetry to verify coaching implementation and provide objective feedback.'
    }
  ];

  const handleComplete = () => {
    localStorage.setItem('ddre_welcome_seen', 'true');
    setShow(false);
    if (onComplete) onComplete();
  };

  if (!show) return null;

  const current = steps[step];
  const Icon = current.icon;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.9 }}
          className="w-full max-w-lg"
        >
          <Card className="bg-white/5 border-white/10 relative">
            <button
              onClick={handleComplete}
              className="absolute top-4 right-4 text-white/60 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
            
            <CardContent className="pt-12 pb-8 px-8 text-center">
              <div className={`w-20 h-20 rounded-full bg-${current.color}-500/20 border border-${current.color}-500/30 flex items-center justify-center mx-auto mb-6`}>
                <Icon className={`w-10 h-10 text-${current.color}-400`} />
              </div>
              
              <h2 className="text-2xl font-bold text-white mb-3">{current.title}</h2>
              <p className="text-white/80 mb-8 leading-relaxed">{current.description}</p>
              
              <div className="flex items-center justify-center gap-2 mb-6">
                {steps.map((_, i) => (
                  <div
                    key={i}
                    className={`h-1.5 rounded-full transition-all ${
                      i === step ? `w-8 bg-${current.color}-500` : 'w-1.5 bg-white/30'
                    }`}
                  />
                ))}
              </div>
              
              <div className="flex gap-3">
                {step < steps.length - 1 ? (
                  <>
                    <Button
                      onClick={handleComplete}
                      variant="outline"
                      className="flex-1 border-white/15 text-white/80"
                    >
                      Skip
                    </Button>
                    <Button
                      onClick={() => setStep(step + 1)}
                      className={`flex-1 bg-${current.color}-600 hover:bg-${current.color}-700`}
                    >
                      Next
                      <ChevronRight className="w-4 h-4 ml-2" />
                    </Button>
                  </>
                ) : (
                  <Button
                    onClick={handleComplete}
                    className={`w-full bg-${current.color}-600 hover:bg-${current.color}-700`}
                  >
                    <Zap className="w-4 h-4 mr-2" />
                    Get Started
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}