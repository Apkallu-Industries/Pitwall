import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { GraduationCap, Zap, TrendingUp, Target } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

export default function DriverCoaching({ coaching, session, unitSystem = 'imperial' }) {
  if (!coaching) return null;

  const parseJsonContent = (text) => {
    if (typeof text !== 'string') return null;
    try {
      const parsed = JSON.parse(text);
      return typeof parsed === 'object' ? parsed : null;
    } catch (_e) {
      return null;
    }
  };

  const formatPressure = (val) => {
    if (val === undefined || val === null || val === '') return '—';
    const num = Number(val);
    if (Number.isNaN(num)) return val;
    if (unitSystem === 'metric') {
      return `${(num / 14.5038).toFixed(2)} bar`;
    }
    return `${num.toFixed(1)} psi`;
  };

  const renderConfigCard = (config, idx) => (
    <div key={`${config.variant || config.name || 'config'}-${idx}`} className="border border-white/10 rounded-lg p-4 bg-white/5/40">
      <div className="flex items-start justify-between gap-3 mb-2">
        <div>
          <div className="text-white font-semibold text-base">{config.name || config.variant || `Setup ${idx + 1}`}</div>
          {config.description && <p className="text-white/80 text-sm mt-1">{config.description}</p>}
        </div>
        {(config.variant || config.name) && (
          <Badge className="bg-cyan-500/20 text-cyan-300 border-cyan-500/40 capitalize">
            {config.variant || 'setup'}
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {config.suspension && (
          <div className="space-y-2">
            <div className="text-sm text-white font-semibold flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-amber-400" /> Suspension
            </div>
            <div className="space-y-1 text-sm text-white">
              {config.suspension.rideHeight && (
                <div className="flex justify-between"><span className="text-white/80">Ride Height</span><span className="font-mono">F {config.suspension.rideHeight.front ?? '—'} • R {config.suspension.rideHeight.rear ?? '—'}</span></div>
              )}
              {config.suspension.camber && (
                <div className="flex justify-between"><span className="text-white/80">Camber</span><span className="font-mono">F {config.suspension.camber.front ?? '—'} • R {config.suspension.camber.rear ?? '—'}</span></div>
              )}
              {config.suspension.toe && (
                <div className="flex justify-between"><span className="text-white/80">Toe</span><span className="font-mono">F {config.suspension.toe.front ?? '—'} • R {config.suspension.toe.rear ?? '—'}</span></div>
              )}
            </div>
          </div>
        )}

        {config.aero && (
          <div className="space-y-2">
            <div className="text-sm text-white font-semibold flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-cyan-400" /> Aero
            </div>
            <div className="space-y-1 text-sm text-white">
              {config.aero.frontWing && <div className="flex justify-between"><span className="text-white/80">Front Wing</span><span className="font-mono">{config.aero.frontWing}</span></div>}
              {config.aero.rearWing && <div className="flex justify-between"><span className="text-white/80">Rear Wing</span><span className="font-mono">{config.aero.rearWing}</span></div>}
              {config.aero.splitter && <div className="flex justify-between"><span className="text-white/80">Splitter</span><span className="font-mono">{config.aero.splitter}</span></div>}
            </div>
          </div>
        )}

        {config.differential && (
          <div className="space-y-2">
            <div className="text-sm text-white font-semibold flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-green-400" /> Differential
            </div>
            <div className="space-y-1 text-sm text-white">
              {Object.entries(config.differential).map(([k, v]) => (
                <div key={k} className="flex justify-between">
                  <span className="text-white/80 capitalize">{k}</span>
                  <span className="font-mono">{v}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {config.tires && (
          <div className="space-y-2">
            <div className="text-sm text-white font-semibold flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-rose-400" /> Tires
            </div>
            <div className="space-y-1 text-sm text-white">
              {config.tires.pressures && (
                <div className="flex justify-between">
                  <span className="text-white/80">Pressures</span>
                  <span className="font-mono">
                    FL {formatPressure(config.tires.pressures.fl)} • FR {formatPressure(config.tires.pressures.fr)} • RL {formatPressure(config.tires.pressures.rl)} • RR {formatPressure(config.tires.pressures.rr)}
                  </span>
                </div>
              )}
              {config.tires.compound && (
                <div className="flex justify-between">
                  <span className="text-white/80">Compound</span>
                  <span className="font-mono">{config.tires.compound}</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  const parsed = parseJsonContent(coaching);
  const hasConfigurations = parsed?.configurations?.length > 0;

  return (
    <Card className="bg-gradient-to-br from-cyan-950/30 to-zinc-900/50 border-cyan-800/30 backdrop-blur">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-cyan-400" />
            AI Driver Coaching
          </CardTitle>
          <Badge className="bg-cyan-500/20 text-cyan-400 border-cyan-500/30">
            Personalized Tips
          </Badge>
        </div>
        <p className="text-white/80 text-sm mt-1">
          {session?.track_name} • {session?.car_name}
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Telemetry-Driven Observations */}
        {session?.sectorDNA && Object.keys(session.sectorDNA).length > 0 && (
          <div className="space-y-3">
            <h3 className="text-xs font-black text-cyan-500/50 uppercase tracking-[0.2em] mb-2 px-1">Telemetry-Driven Observations</h3>
            <div className="grid grid-cols-1 gap-3">
              {Object.entries(session.sectorDNA)
                .filter(([_, dna]) => (dna.smoothness + dna.slipMastery + dna.sympathy) / 3 < 70)
                .slice(0, 3)
                .map(([id, dna]) => {
                  const score = Math.round((dna.smoothness + dna.slipMastery + dna.sympathy) / 3);
                  let hint = "Analyzing technical volatility...";
                  let iconColor = "text-cyan-400";
                  
                  if (dna.smoothness < dna.slipMastery && dna.smoothness < dna.sympathy) {
                    hint = "High input volatility detected. Focus on smoother steering transitions and progressive brake releases.";
                    iconColor = "text-amber-400";
                  } else if (dna.slipMastery < dna.smoothness && dna.slipMastery < dna.sympathy) {
                    hint = "Excessive slip detected. You are over-driving the tire surface on exit. Moderate throttle application.";
                    iconColor = "text-rose-400";
                  } else if (dna.sympathy < 70) {
                    hint = "Mechanical stress alert. Brake temps out of range. Shorten brake duration or adjust bias forward.";
                    iconColor = "text-purple-400";
                  }

                  return (
                    <div key={id} className="flex items-start gap-3 p-3 bg-black/40 rounded-lg border border-white/10/50">
                      <div className="flex-shrink-0 w-7 h-7 rounded bg-white/5 border border-white/15 flex items-center justify-center font-bold text-[10px] text-white/80">
                        S{id}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className={`text-[9px] font-bold ${iconColor} uppercase tracking-wider`}>Technique Delta ({score}%)</span>
                        </div>
                        <p className="text-white/80 text-xs leading-relaxed">
                          {hint}
                        </p>
                      </div>
                    </div>
                  );
                })}
            </div>
            <div className="h-px bg-white/10 w-full my-4" />
          </div>
        )}

        {hasConfigurations ? (
          <div className="space-y-3">
            {parsed.configurations.map((config, idx) => renderConfigCard(config, idx))}
          </div>
        ) : (
          <div className="prose prose-invert prose-sm max-w-none">
            <ReactMarkdown
              components={{
                h1: ({ children }) => <h1 className="text-xl font-bold text-cyan-400 mt-4 mb-2">{children}</h1>,
                h2: ({ children }) => <h2 className="text-lg font-semibold text-cyan-400 mt-3 mb-2">{children}</h2>,
                h3: ({ children }) => <h3 className="text-base font-medium text-cyan-300 mt-3 mb-2 flex items-center gap-2">
                  <Target className="w-4 h-4" />
                  {children}
                </h3>,
                h4: ({ children }) => <h4 className="text-sm font-bold text-white mt-3 mb-1 uppercase tracking-wider">{children}</h4>,
                h5: ({ children }) => <h5 className="text-xs font-bold text-white mt-2 mb-1 uppercase">{children}</h5>,
                h6: ({ children }) => <h6 className="text-xs font-bold text-white mt-2 mb-1">{children}</h6>,
                p: ({ children }) => <p className="text-white leading-relaxed mb-3">{children}</p>,
                ul: ({ children }) => <ul className="space-y-2 my-3">{children}</ul>,
                li: ({ children }) => (
                  <li className="flex items-start gap-2 text-white">
                    <Zap className="w-4 h-4 text-cyan-400 mt-1 flex-shrink-0" />
                    <span>{children}</span>
                  </li>
                ),
                strong: ({ children }) => <strong className="text-cyan-300 font-semibold">{children}</strong>,
                em: ({ children }) => <em className="text-amber-400">{children}</em>,
                code: ({ children }) => (
                  <code className="bg-cyan-900/30 text-cyan-300 px-1.5 py-0.5 rounded text-sm">
                    {children}
                  </code>
                ),
                blockquote: ({ children }) => (
                  <blockquote className="border-l-2 border-cyan-500 pl-4 my-4 text-white/80 italic bg-cyan-950/20 py-2 rounded-r">
                    {children}
                  </blockquote>
                ),
              }}
            >
              {coaching}
            </ReactMarkdown>
          </div>
        )}
      </CardContent>
    </Card>
  );
}