// src/sims/LMU/components/LmuAiCoachingPanel.jsx
import React, { useState } from 'react';
import { aiOrchestrator } from '../../../lib/aiOrchestrator';
import { Brain, Sparkles, AlertCircle, CheckCircle2, ChevronRight } from 'lucide-react';
import { Button } from "@core/components/ui/button";

export function LmuAiCoachingPanel({ session, frame }) {
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [result, setResult] = useState(null);
    const [error, setError] = useState(null);

    const handleAnalyze = async () => {
        setIsAnalyzing(true);
        setError(null);
        try {
            const analysis = await aiOrchestrator.analyze({
                telemetry: [frame], // Currently just the last frame for live coaching
                userContext: {
                    track: session?.trackName,
                    carModel: session?.carName
                },
                mode: 'llm'
            });
            setResult(analysis);
        } catch (err) {
            setError(err.message);
        } finally {
            setIsAnalyzing(false);
        }
    };

    return (
        <div className="bg-white/5 border border-white/10 rounded-3xl p-6 backdrop-blur-xl h-full flex flex-col">
            <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-game-color/20 rounded-xl">
                        <Brain className="w-5 h-5 text-game-color" />
                    </div>
                    <div>
                        <h3 className="text-sm font-black uppercase tracking-widest text-white/90">Sovereign AI Coach</h3>
                        <p className="text-[10px] text-white/40 uppercase tracking-tighter">Live Telemetry Analysis via LM Studio</p>
                    </div>
                </div>
                <Button
                    onClick={handleAnalyze}
                    disabled={isAnalyzing}
                    className="bg-game-color hover:bg-game-color/80 text-white rounded-xl px-6 h-10 gap-2 border-none shadow-lg shadow-game-color/20 transition-all font-black uppercase text-[10px] tracking-widest"
                >
                    {isAnalyzing ? (
                        <Sparkles className="w-3 h-3 animate-spin" />
                    ) : (
                        <Sparkles className="w-3 h-3" />
                    )}
                    {isAnalyzing ? 'Analyzing...' : 'Consult Coach'}
                </Button>
            </div>

            <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar space-y-4">
                {!result && !error && !isAnalyzing && (
                    <div className="flex flex-col items-center justify-center h-full opacity-40 text-center px-8">
                        <Brain className="w-12 h-12 mb-4" />
                        <p className="text-xs font-medium italic">"Standing by. Trigger a consultation to analyze your ERS recovery and Aero Rake stability."</p>
                    </div>
                )}

                {isAnalyzing && (
                    <div className="space-y-4 animate-pulse">
                        <div className="h-4 bg-white/5 rounded-full w-3/4"></div>
                        <div className="h-4 bg-white/5 rounded-full w-1/2"></div>
                        <div className="h-20 bg-white/5 rounded-2xl w-full"></div>
                    </div>
                )}

                {error && (
                    <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl flex gap-3 text-red-400">
                        <AlertCircle className="w-5 h-5 flex-shrink-0" />
                        <div>
                            <p className="text-xs font-bold uppercase mb-1">Analysis Offline</p>
                            <p className="text-[10px] opacity-80">{error}</p>
                        </div>
                    </div>
                )}

                {result && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <div className="p-4 bg-game-color/5 border border-game-color/10 rounded-2xl italic text-xs leading-relaxed text-white/80">
                            "{result.summary}"
                        </div>

                        <div className="space-y-3">
                            <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-white/40 flex items-center gap-2">
                                <ChevronRight className="w-3 h-3" />
                                Engineering Recommendations
                            </h4>
                            {result.suggestions.map((s, i) => (
                                <div key={i} className="p-4 bg-white/5 border border-white/10 rounded-2xl border-l-4 border-l-game-color group hover:bg-white/10 transition-colors">
                                    <div className="flex justify-between items-start mb-2">
                                        <span className="text-[10px] font-black uppercase text-game-color">{s.parameter}</span>
                                        <div className="flex items-center gap-1 bg-game-color/20 px-2 py-0.5 rounded-full">
                                            <span className="text-[8px] font-black text-game-color">{Math.round(s.confidence * 100)}% CONF</span>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 mb-2">
                                        <span className="text-xs font-mono text-white/40">{s.currentValue}</span>
                                        <ChevronRight className="w-3 h-3 text-white/20" />
                                        <span className="text-xs font-mono text-white font-bold">{s.newValue}</span>
                                    </div>
                                    <ul className="space-y-1">
                                        {s.reasons.map((r, ri) => (
                                            <li key={ri} className="text-[10px] text-white/60 flex gap-2">
                                                <span className="text-game-color">•</span> {r}
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            <div className="mt-6 pt-6 border-t border-white/5 flex items-center justify-between opacity-40">
                <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3 h-3 text-green-400" />
                    <span className="text-[8px] font-black uppercase tracking-widest">Model: Llama 3 8B</span>
                </div>
                <span className="text-[8px] font-black uppercase tracking-widest">Ref: LMU-HYBRID-AERO-V1</span>
            </div>
        </div>
    );
}
