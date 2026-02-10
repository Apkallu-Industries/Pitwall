import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@core/components/ui/card";
import { Input } from "@core/components/ui/input";
import { Label } from "@core/components/ui/label";
import { Button } from "@core/components/ui/button";
import { Volume2, Save, Info } from 'lucide-react';
import { toast } from 'sonner';

const POPULAR_VOICES = [
  { id: 'EXAVITQu4vr4xnSDxMaL', name: 'Sarah', description: 'Professional female voice' },
  { id: '21m00Tcm4TlvDq8ikWAM', name: 'Rachel', description: 'Calm American female' },
  { id: 'AZnzlk1XvdvUeBnXmlld', name: 'Domi', description: 'Strong American female' },
  { id: 'ErXwobaYiN019PkySvjV', name: 'Antoni', description: 'Well-rounded American male' },
  { id: 'VR6AewLTigWG4xSOukaG', name: 'Arnold', description: 'Crisp American male' },
  { id: 'pNInz6obpgDQGcFmaJgB', name: 'Adam', description: 'Deep American male' },
];

export default function TTSSettings({ onSave, initialVoiceId }) {
  const [voiceId, setVoiceId] = useState(initialVoiceId || POPULAR_VOICES[0].id);
  const [customVoiceId, setCustomVoiceId] = useState('');
  const [useCustom, setUseCustom] = useState(false);
  const [apiKey, setApiKey] = useState('');

  useEffect(() => {
    const loadConfig = async () => {
      if (window.electronAPI?.invoke) {
        const result = await window.electronAPI.invoke('app:getGlobalConfig');
        if (result.success && result.config.voice) {
          const v = result.config.voice;
          setApiKey(v.apiKey || '');
          const currentVoiceId = v.voiceId || initialVoiceId || POPULAR_VOICES[0].id;
          if (POPULAR_VOICES.find(pv => pv.id === currentVoiceId)) {
            setVoiceId(currentVoiceId);
            setUseCustom(false);
          } else {
            setCustomVoiceId(currentVoiceId);
            setUseCustom(true);
          }
        }
      }
    };
    loadConfig();
  }, [initialVoiceId]);

  const [saveStatus, setSaveStatus] = useState(null); // 'saving', 'saved'

  const handleSave = async () => {
    setSaveStatus('saving');
    const finalVoiceId = useCustom ? customVoiceId : voiceId;
    if (!finalVoiceId) {
      toast.error('Please select or enter a voice ID');
      setSaveStatus(null);
      return;
    }

    if (window.electronAPI?.invoke) {
      try {
        const result = await window.electronAPI.invoke('app:getGlobalConfig');
        const currentConfig = result.success ? result.config : {};
        
        const newConfig = {
          ...currentConfig,
          voice: {
            ...currentConfig.voice,
            apiKey: apiKey.trim(),
            voiceId: finalVoiceId,
            enabled: true
          }
        };

        await window.electronAPI.invoke('app:saveGlobalConfig', newConfig);
        
        // Also update local storage for any legacy parts still reading it
        localStorage.setItem('elevenlabs_api_key', apiKey.trim());
        localStorage.setItem('tts_voice_id', finalVoiceId);
        
        if (onSave) onSave(finalVoiceId);
        
        setSaveStatus('saved');
        toast.success('Voice settings securely persisted to global config');
        setTimeout(() => setSaveStatus(null), 3000);
      } catch (err) {
        console.error('Failed to save voice settings:', err);
        toast.error('Failed to persist settings');
        setSaveStatus(null);
      }
    } else {
      // Fallback for non-electron environment if any
      localStorage.setItem('elevenlabs_api_key', apiKey.trim());
      if (onSave) onSave(finalVoiceId);
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus(null), 3000);
    }
  };

  return (
    <Card className="bg-white/5/50 border-white/10 backdrop-blur">
      <CardHeader className="pb-4">
        <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
          <Volume2 className="w-5 h-5 text-cyan-500" />
          Text-to-Speech Settings
        </CardTitle>
        <CardDescription className="text-white/80">
          Configure ElevenLabs voice for reading setup advice aloud
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!useCustom ? (
          <div className="space-y-3">
            <Label className="text-white/80 text-sm">Popular Voices</Label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {POPULAR_VOICES.map((voice) => (
                <button
                  key={voice.id}
                  onClick={() => setVoiceId(voice.id)}
                  className={`p-3 rounded-lg border text-left transition-all ${
                    voiceId === voice.id
                      ? 'bg-cyan-500/20 border-cyan-500/50 text-white'
                      : 'bg-white/10/30 border-white/15 text-white hover:border-white/40'
                  }`}
                >
                  <div className="font-medium text-sm">{voice.name}</div>
                  <div className="text-xs text-white/60 mt-0.5">{voice.description}</div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <Label className="text-white/80 text-sm">Custom Voice ID</Label>
            <Input
              value={customVoiceId}
              onChange={(e) => setCustomVoiceId(e.target.value)}
              placeholder="Enter ElevenLabs Voice ID"
              className="bg-white/10 border-white/15 text-white"
            />
          </div>
        )}

        <Button
          variant="outline"
          size="sm"
          onClick={() => setUseCustom(!useCustom)}
          className="w-full border-white/15 text-white/80 hover:text-white"
        >
          {useCustom ? 'Use Popular Voice' : 'Use Custom Voice ID'}
        </Button>

        <div className="flex items-start gap-2 p-3 bg-white/10/30 rounded-lg border border-white/15/50">
          <Info className="w-4 h-4 text-cyan-500 mt-0.5 flex-shrink-0" />
          <div className="text-xs text-white/80 space-y-1">
            <p>Get your voice ID from the ElevenLabs dashboard. Premium voices require an ElevenLabs subscription.</p>
            <div className="space-y-1">
              <Label className="text-white/80 text-xs">ElevenLabs API Key</Label>
              <Input
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Enter ElevenLabs API key"
                className="bg-white/10 border-white/15 text-white"
                type="password"
                autoComplete="off"
              />
              <p className="text-[11px] text-white/60">Stored locally only; used for on-device TTS calls.</p>
            </div>
          </div>
        </div>

        <Button
          onClick={handleSave}
          disabled={saveStatus === 'saving'}
          className="w-full bg-cyan-600 hover:bg-cyan-700 text-white flex items-center justify-center gap-2"
        >
          {saveStatus === 'saving' ? (
            <span className="flex items-center gap-2 animate-pulse">
              <div className="w-2 h-2 bg-white rounded-full animate-ping"></div>
              SYNCING_TO_DATABASE...
            </span>
          ) : saveStatus === 'saved' ? (
            <span className="flex items-center gap-2">
              ✅ SECURELY_PERSISTED
            </span>
          ) : (
            <>
              <Save className="w-4 h-4" />
              Save Voice Settings
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}