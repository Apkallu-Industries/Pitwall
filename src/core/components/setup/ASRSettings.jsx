import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@core/components/ui/card';
import { Input } from '@core/components/ui/input';
import { Label } from '@core/components/ui/label';
import { Button } from '@core/components/ui/button';
import { Switch } from '@core/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@core/components/ui/select';
import { Save, Radio, Mic, Activity, Bug } from 'lucide-react';
import { toast } from 'sonner';

const DEFAULT_MODEL = 'whisper-small';
const DEFAULT_LANGUAGE = 'en';

const readStored = (key, fallback = '') => {
  if (typeof localStorage === 'undefined') return fallback;
  const value = localStorage.getItem(key);
  return value !== null ? value : fallback;
};

export default function ASRSettings() {
  const [enabled, setEnabled] = useState(() => readStored('asr_enabled', 'false') === 'true');
  const [serverUrl, setServerUrl] = useState(() => readStored('asr_url', ''));
  const [model, setModel] = useState(() => readStored('asr_model', DEFAULT_MODEL) || DEFAULT_MODEL);
  const [language, setLanguage] = useState(() => readStored('asr_language', DEFAULT_LANGUAGE) || DEFAULT_LANGUAGE);
  const [confidence, setConfidence] = useState(() => readStored('asr_confidence', '0'));
  const [vadEnabled, setVadEnabled] = useState(() => readStored('asr_vad_enabled', 'false') === 'true');
  const [debugEnabled, setDebugEnabled] = useState(() => readStored('asr_debug', 'false') === 'true');

  useEffect(() => {
    setEnabled(readStored('asr_enabled', 'false') === 'true');
  }, []);

  const handleSave = () => {
    localStorage.setItem('asr_enabled', enabled ? 'true' : 'false');
    localStorage.setItem('asr_url', serverUrl.trim());
    localStorage.setItem('asr_model', model.trim() || DEFAULT_MODEL);
    localStorage.setItem('asr_language', language || DEFAULT_LANGUAGE);
    localStorage.setItem('asr_confidence', confidence || '0');
    localStorage.setItem('asr_vad_enabled', vadEnabled ? 'true' : 'false');
    localStorage.setItem('asr_debug', debugEnabled ? 'true' : 'false');
    toast.success('ASR settings saved');
  };

  return (
    <Card className="bg-white/5/50 border-white/10 backdrop-blur">
      <CardHeader className="pb-4">
        <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
          <Radio className="w-5 h-5 text-purple-400" />
          Speech Recognition (ASR)
        </CardTitle>
        <CardDescription className="text-white/80">
          Configure local-first transcription with LM Studio autodetect and backend fallback
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Mic className="w-4 h-4 text-purple-400" />
            <div>
              <p className="text-sm text-white">Enable ASR</p>
              <p className="text-xs text-white/60">Uses push-to-talk microphone input</p>
            </div>
          </div>
          <Switch checked={enabled} onCheckedChange={setEnabled} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label className="text-sm text-white/80">Local ASR URL (optional)</Label>
            <Input
              value={serverUrl}
              onChange={(e) => setServerUrl(e.target.value)}
              placeholder="http://localhost:1234"
              className="bg-white/10 border-white/15 text-white"
            />
            <p className="text-[11px] text-white/60">Leave blank to autodetect LM Studio on localhost.</p>
          </div>

          <div className="space-y-2">
            <Label className="text-sm text-white/80">Model</Label>
            <Input
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder={DEFAULT_MODEL}
              className="bg-white/10 border-white/15 text-white"
            />
            <p className="text-[11px] text-white/60">e.g., whisper-small, whisper-large-v3</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="space-y-2">
            <Label className="text-sm text-white/80">Language</Label>
            <Select value={language} onValueChange={setLanguage}>
              <SelectTrigger className="bg-white/10 border-white/15 text-white">
                <SelectValue placeholder="Select language" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="en">English (auto)</SelectItem>
                <SelectItem value="en-US">English (US)</SelectItem>
                <SelectItem value="en-GB">English (UK)</SelectItem>
                <SelectItem value="de-DE">German</SelectItem>
                <SelectItem value="fr-FR">French</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label className="text-sm text-white/80">Confidence threshold</Label>
            <Input
              type="number"
              step="0.05"
              min="0"
              max="1"
              value={confidence}
              onChange={(e) => setConfidence(e.target.value)}
              placeholder="0.0"
              className="bg-white/10 border-white/15 text-white"
            />
            <p className="text-[11px] text-white/60">Skip results below this confidence (if provided).</p>
          </div>

          <div className="space-y-2">
            <Label className="text-sm text-white/80">VAD / Auto-stop</Label>
            <div className="flex items-center justify-between rounded-lg border border-white/15 bg-white/10/40 px-3 py-2">
              <div className="flex items-center gap-2 text-sm text-white">
                <Activity className="w-4 h-4 text-green-400" />
                <span>Silence detection</span>
              </div>
              <Switch checked={vadEnabled} onCheckedChange={setVadEnabled} />
            </div>
            <p className="text-[11px] text-white/60">Some ASR servers honor VAD flags; otherwise ignored.</p>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-white/15 bg-white/10/40 px-3 py-2">
          <div className="flex items-center gap-2 text-sm text-white">
            <Bug className="w-4 h-4 text-amber-400" />
            <span>Debug overlay</span>
          </div>
          <Switch checked={debugEnabled} onCheckedChange={setDebugEnabled} />
        </div>
        <p className="text-[11px] text-white/60">Shows latest transcript/error in bottom-left overlay.</p>

        <Button
          onClick={handleSave}
          className="w-full bg-purple-600 hover:bg-purple-700 text-white flex items-center gap-2"
        >
          <Save className="w-4 h-4" />
          Save ASR Settings
        </Button>
      </CardContent>
    </Card>
  );
}
