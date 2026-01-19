/**
 * AiAnalyticsView - AI-powered driving analysis and coaching feedback
 * 
 * Explains what AI Analytics does and shows recent coaching insights.
 */

import React from 'react';
import { useTelemetrySession } from '@shared/hooks/useTelemetrySession';
import { Brain, Lightbulb, TrendingUp, AlertCircle } from 'lucide-react';

export function AiAnalyticsView({ gameId = 'acc' }) {
    const { session, state } = useTelemetrySession(gameId);
    const aiCoaching = session?.aiCoaching;
    const lastAnalysis = session?.lastAnalysis;

    return (
        <div className="flex flex-col gap-6 p-4 max-w-4xl mx-auto">

            {/* Explainer Section */}
            <div className="bg-gradient-to-r from-purple-500/10 to-blue-500/10 border border-purple-500/20 rounded-2xl p-6">
                <div className="flex items-start gap-4">
                    <div className="p-3 bg-purple-500/20 rounded-xl">
                        <Brain className="w-8 h-8 text-purple-400" />
                    </div>
                    <div>
                        <h2 className="text-xl font-bold text-white mb-2">AI Analytics</h2>
                        <p className="text-white/60 text-sm leading-relaxed">
                            DDRE uses an AI co-pilot (powered by LM Studio) to analyze your driving in real-time.
                            It observes telemetry patterns—braking points, throttle application, racing lines—and
                            provides personalized coaching insights after each session.
                        </p>
                        <div className="mt-4 flex flex-wrap gap-3">
                            <div className="flex items-center gap-2 text-xs text-white/40">
                                <Lightbulb className="w-4 h-4 text-amber-400" />
                                <span>Corner-specific tips</span>
                            </div>
                            <div className="flex items-center gap-2 text-xs text-white/40">
                                <TrendingUp className="w-4 h-4 text-green-400" />
                                <span>Lap-over-lap improvement tracking</span>
                            </div>
                            <div className="flex items-center gap-2 text-xs text-white/40">
                                <AlertCircle className="w-4 h-4 text-rose-400" />
                                <span>Incident prevention alerts</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Coaching Status */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                <h3 className="text-white/50 font-bold uppercase tracking-widest text-xs mb-4">
                    Coaching Status
                </h3>
                {state.isConnected ? (
                    <div className="text-white/70">
                        {aiCoaching?.message ? (
                            <p className="text-lg italic">"{aiCoaching.message}"</p>
                        ) : (
                            <p className="text-white/40">AI is observing your session. Insights will appear after lap completion.</p>
                        )}
                    </div>
                ) : (
                    <p className="text-white/40">Connect to a session to receive AI coaching.</p>
                )}
            </div>

            {/* Last Analysis (if available) */}
            {lastAnalysis && (
                <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                    <h3 className="text-white/50 font-bold uppercase tracking-widest text-xs mb-4">
                        Last Analysis
                    </h3>
                    <pre className="text-xs text-white/60 font-mono overflow-auto">
                        {JSON.stringify(lastAnalysis, null, 2)}
                    </pre>
                </div>
            )}

        </div>
    );
}

export default AiAnalyticsView;
