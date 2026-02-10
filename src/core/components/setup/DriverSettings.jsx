import React from 'react';
import { Label } from "@core/components/ui/label";
import { Input } from "@core/components/ui/input";
import { Button } from "@core/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@core/components/ui/select";
import { UserCircle, Volume2 } from 'lucide-react';

export default function DriverSettings({ config, onChange }) {
  if (!config || !config.driver) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 p-4 bg-cyan-500/5 rounded-lg border border-cyan-500/10 mb-6">
        <UserCircle className="w-5 h-5 text-cyan-400" />
        <div>
          <p className="text-sm font-black uppercase">Driver Identity</p>
          <p className="text-[10px] text-white/60 uppercase font-medium">Personalize how the AI addresses you</p>
        </div>
      </div>

      <div className="space-y-4">
        <div className="space-y-2">
          <Label className="text-xs font-black text-white/60 uppercase">Preferred Name</Label>
          <div className="flex gap-2">
            <Input 
              value={config.driver.preferredName || ''}
              onChange={(e) => onChange({ 
                ...config, 
                driver: { ...config.driver, preferredName: e.target.value } 
              })}
              placeholder="Your preferred name..."
              className="bg-white/5 border-white/10 font-mono"
            />
            <Button 
              size="icon" 
              variant="outline" 
              className="bg-cyan-500/10 border-cyan-500/20 hover:bg-cyan-500/20 text-cyan-400 shrink-0"
              onClick={async () => {
                if (window.electronAPI && config.driver.preferredName) {
                  await window.electronAPI.invoke('voice:test', `Greeting, ${config.driver.preferredName}. Your identity has been verified.`);
                }
              }}
              title="Test Name Pronunciation"
            >
              <Volume2 className="w-4 h-4" />
            </Button>
          </div>
          <div className="flex flex-col gap-1">
            <p className="text-[10px] text-white/40">If empty, the AI will use your simulator profile name.</p>
            {(!config.voice?.apiKey || !config.voice?.enabled) && (
              <p className="text-[10px] text-amber-400/80 font-bold uppercase animate-pulse">
                ⚠️ [Radio Silent] Configure ElevenLabs in "Voice" tab to hear this
              </p>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <Label className="text-xs font-black text-white/60 uppercase">Gender / Salutation</Label>
          <Select 
            value={config.driver.gender || 'neutral'} 
            onValueChange={(val) => onChange({ 
              ...config, 
              driver: { ...config.driver, gender: val } 
            })}
          >
            <SelectTrigger className="bg-white/5 border-white/10 font-mono">
              <SelectValue placeholder="Select gender..." />
            </SelectTrigger>
            <SelectContent className="bg-white/10 border-white/15">
              <SelectItem value="male">Male</SelectItem>
              <SelectItem value="female">Female</SelectItem>
              <SelectItem value="neutral">Neutral / Professional</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-[10px] text-white/40">Helps the AI use proper terminology and tone.</p>
        </div>
      </div>
    </div>
  );
}
