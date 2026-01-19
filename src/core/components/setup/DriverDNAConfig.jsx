import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Label } from "@core/components/ui/label";
import { Button } from "@core/components/ui/button";
import { Badge } from "@core/components/ui/badge";
import { Brain, UserCircle, Car, ShieldCheck, Zap } from 'lucide-react';
import { toast } from 'sonner';

/**
 * DriverDNAConfig Component (The Stig Profile)
 * Premium UI for configuring driver personalization tokens.
 */
export default function DriverDNAConfig() {
  const [dna, setDna] = useState({
    rotation_preference: 'balanced',
    braking_style: 'early_linear',
    curb_aggression: 'moderate',
    stability_bias: 'conservative',
    compliance_preference: 'soft'
  });

  const [inferredDna, setInferredDna] = useState(null);
  const [autoLearn, setAutoLearn] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('driver_dna');
    if (saved) {
      setDna(JSON.parse(saved));
    }
  }, []);

  // Real-time style inference listener
  useEffect(() => {
    const socket = new WebSocket('ws://localhost:3021');

    socket.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.type === 'dna-insight') {
        setInferredDna(msg.markers);
        
        // If auto-learn is on, and we have a high confidence change, suggest it
        if (autoLearn) {
          // Future: Add confidence check before auto-applying or notifying
        }
      }
    };

    return () => socket.close();
  }, [autoLearn]);

  const saveDNA = (newDna) => {
    setDna(newDna);
    localStorage.setItem('driver_dna', JSON.stringify(newDna));
    toast.success('Driver DNA Updated: "The Stig" profile synced.');
  };

  const TraitButton = ({ trait, value, label, activeColor }) => (
    <Button
      variant="outline"
      size="sm"
      onClick={() => saveDNA({ ...dna, [trait]: value })}
      className={`border-white/10 text-xs transition-all duration-300 ${
        dna[trait] === value 
          ? `${activeColor} border-current shadow-[0_0_10px_rgba(var(--current-color),0.2)]` 
          : 'hover:bg-white/10 text-white/60'
      }`}
    >
      {label}
    </Button>
  );

  return (
    <div className="space-y-4">
      <Card className="bg-white/5/50 border-white/10 backdrop-blur shadow-xl overflow-hidden">
        <div className="absolute top-0 right-0 p-4 opacity-10">
          <UserCircle className="w-24 h-24 text-white" />
        </div>
        
        <CardHeader className="pb-4 border-b border-white/10/50">
          <CardTitle className="text-lg font-bold text-white flex items-center gap-2">
            <Brain className="w-5 h-5 text-indigo-400" />
            Driver DNA: "The Stig" Profile
          </CardTitle>
          <div className="flex items-center gap-3">
            <p className="text-white/60 text-sm">
              Configure your driving style to personalize AI setup recommendations.
            </p>
            <div className="flex items-center gap-2 ml-auto bg-white/10 px-3 py-1 rounded-full border border-white/15/50">
              <span className="text-[10px] font-bold text-white/80 uppercase tracking-widest">Auto-Learn</span>
              <input 
                type="checkbox" 
                checked={autoLearn} 
                onChange={(e) => setAutoLearn(e.target.checked)}
                className="w-3 h-3 accent-indigo-500"
              />
            </div>
          </div>
        </CardHeader>
        
        <CardContent className="space-y-6 pt-6">
          {/* Rotation Preference */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-white flex items-center gap-2">
                <Car className="w-4 h-4 text-cyan-400" />
                Rotation Preference
              </Label>
              <Badge variant="outline" className="text-[10px] uppercase tracking-tighter border-white/10 text-white/60 font-mono">
                {dna.rotation_preference}
              </Badge>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <TraitButton trait="rotation_preference" value="stable" label="Stable / Tight" activeColor="text-blue-400" />
              <TraitButton trait="rotation_preference" value="balanced" label="Balanced" activeColor="text-cyan-400" />
              <TraitButton trait="rotation_preference" value="rotate" label="Oversteer / Rotate" activeColor="text-orange-400" />
            </div>
            <p className="text-[11px] text-white/40 italic">
              AI will prioritize rear stability vs off-throttle rotation.
            </p>
          </div>

          {/* Braking Style */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-white flex items-center gap-2">
                <Zap className="w-4 h-4 text-yellow-400" />
                Braking Style
              </Label>
              <Badge variant="outline" className="text-[10px] uppercase tracking-tighter border-white/10 text-white/60 font-mono">
                {dna.braking_style.replace('_', ' ')}
              </Badge>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <TraitButton trait="braking_style" value="early_linear" label="Early & Linear" activeColor="text-green-400" />
              <TraitButton trait="braking_style" value="late_trail" label="Late & Trail-heavy" activeColor="text-yellow-400" />
            </div>
          </div>

          {/* Curb Aggression */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-purple-400" />
                Curb Aggression
              </Label>
              <Badge variant="outline" className="text-[10px] uppercase tracking-tighter border-white/10 text-white/60 font-mono">
                {dna.curb_aggression}
              </Badge>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <TraitButton trait="curb_aggression" value="avoid" label="Avoid" activeColor="text-white/80" />
              <TraitButton trait="curb_aggression" value="moderate" label="Moderate" activeColor="text-purple-400" />
              <TraitButton trait="curb_aggression" value="aggressive" label="Aggressive" activeColor="text-fuchsia-400" />
            </div>
          </div>

          {/* Compliance vs Platform */}
          <div className="space-y-3">
            <Label className="text-white flex items-center gap-2">
              <Car className="w-4 h-4 text-indigo-400" />
              Chassis Philosophy
            </Label>
            <div className="grid grid-cols-2 gap-2">
              <TraitButton trait="compliance_preference" value="stiff" label="Aero Platform (Stiff)" activeColor="text-blue-400" />
              <TraitButton trait="compliance_preference" value="soft" label="Compliance (Soft)" activeColor="text-emerald-400" />
            </div>
          </div>
        </CardContent>
      </Card>

      {inferredDna && (
        <div className="bg-orange-500/5 border border-orange-500/20 rounded-lg p-4 animate-in fade-in slide-in-from-bottom-2 duration-500">
          <div className="flex items-start gap-3">
            <Zap className="w-5 h-5 text-orange-400 mt-0.5" />
            <div className="space-y-1">
              <span className="text-orange-400 font-bold uppercase tracking-widest text-[10px] block">Style Drift Detected</span>
              <p className="text-xs text-white/60 leading-relaxed">
                The Cathedral suggests your current driving style matches: 
                <span className="text-white ml-1">
                  {Object.entries(inferredDna).map(([k, v]) => `${v}`).join(', ')}
                </span>
              </p>
              <Button 
                variant="ghost" 
                size="sm" 
                className="h-6 text-[10px] text-orange-400 hover:text-orange-300 hover:bg-orange-500/10 p-0"
                onClick={() => saveDNA({ ...dna, ...inferredDna })}
              >
                Sync DNA to Current Style →
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="bg-indigo-500/5 border border-indigo-500/20 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <Brain className="w-5 h-5 text-indigo-400 mt-0.5" />
          <p className="text-xs text-white/60 leading-relaxed">
            <span className="text-indigo-400 font-bold uppercase tracking-widest block mb-1">Stig Intelligence Active</span>
            Antigravity will now automatically weigh these traits against standard engineering logic when suggesting setup changes.
          </p>
        </div>
      </div>
    </div>
  );
}
