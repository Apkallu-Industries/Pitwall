/**
 * DiscordSettings.jsx
 * Settings panel for Discord webhook integration
 * Allows users to configure webhook URL for prediction sharing
 */

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Button } from "@core/components/ui/button";
import { Input } from "@core/components/ui/input";
import { Label } from "@core/components/ui/label";
import { Badge } from "@core/components/ui/badge";
import { Switch } from "@core/components/ui/switch";
import { 
  MessageSquare, 
  CheckCircle2, 
  XCircle, 
  Eye, 
  EyeOff,
  Send,
  AlertTriangle
} from 'lucide-react';
import { toast } from 'sonner';
import { saveDiscordSettings, isDiscordConfigured, dispatchPrediction } from '@/lib/DiscordEventService';

export default function DiscordSettings() {
  const [enabled, setEnabled] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [showUrl, setShowUrl] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  // Load settings on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem('ddre_discord_settings');
      if (stored) {
        const settings = JSON.parse(stored);
        setEnabled(settings.enabled || false);
        setWebhookUrl(settings.webhookUrl || '');
      }
    } catch (e) {
      console.error('Failed to load Discord settings:', e);
    }
  }, []);

  const [saveStatus, setSaveStatus] = useState(null); // 'saving', 'saved'

  const handleSave = () => {
    setSaveStatus('saving');
    const success = saveDiscordSettings({ enabled, webhookUrl });
    
    setTimeout(() => {
      if (success) {
        setSaveStatus('saved');
        toast.success('Discord settings synced to profile');
        setHasChanges(false);
        setTimeout(() => setSaveStatus(null), 3000);
      } else {
        setSaveStatus(null);
        toast.error('Failed to save settings');
      }
    }, 800);
  };

  const handleTest = async () => {
    if (!webhookUrl) {
      toast.error('Please enter a webhook URL first');
      return;
    }

    setIsTesting(true);
    
    // Create a test prediction payload
    const testPayload = {
      prediction_id: 'test-prediction',
      timestamp: new Date().toISOString(),
      inputs: {
        game: 'test',
        track: 'Test Track',
        car: 'Test Car',
        weather: 'dry',
        track_temp: 30,
        air_temp: 25
      },
      predictions: {
        conservative: '1:30.000',
        most_likely: '1:28.500',
        optimistic: '1:27.000'
      },
      quality_score: 92,
      confidence_narrative: 'Test prediction from DDRE Discord settings',
      model_config: { agent_contract_version: '1.0.0' }
    };

    try {
      // Temporarily save settings to test
      saveDiscordSettings({ enabled: true, webhookUrl });
      
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: 'DDRE Prediction Oracle',
          embeds: [{
            title: '🧪 Test Prediction',
            color: 0x9442BE,
            description: 'This is a test message from DDRE Discord settings. If you see this, your webhook is configured correctly!',
            timestamp: new Date().toISOString(),
            footer: { text: 'DDRE Prediction Engine v1.0.0' }
          }]
        })
      });

      if (response.ok) {
        toast.success('Test message sent! Check your Discord channel.');
      } else {
        toast.error(`Webhook test failed: ${response.status}`);
      }
    } catch (error) {
      toast.error('Failed to send test: ' + error.message);
    } finally {
      setIsTesting(false);
    }
  };

  const isConfigured = enabled && webhookUrl;

  return (
    <Card className="bg-white/5/50 border-white/10">
      <CardHeader>
        <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-purple-400" />
          Discord Integration
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Current Status */}
        <div className="bg-white/10 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm text-white/80">Discord Webhooks</span>
            {isConfigured ? (
              <Badge className="bg-green-500/20 text-green-400 border-green-500/30">
                <CheckCircle2 className="w-3 h-3 mr-1" />
                Configured
              </Badge>
            ) : (
              <Badge variant="outline" className="bg-white/30/50 text-white/80 border-white/20">
                <XCircle className="w-3 h-3 mr-1" />
                Not Configured
              </Badge>
            )}
          </div>

          <div className="flex items-center justify-between">
            <Label htmlFor="discord-enabled" className="text-sm text-white/80">
              Enable Discord Sharing
            </Label>
            <Switch 
              id="discord-enabled"
              checked={enabled}
              onCheckedChange={(checked) => {
                setEnabled(checked);
                setHasChanges(true);
              }}
            />
          </div>
        </div>

        {/* Webhook URL Input */}
        <div className="space-y-2">
          <Label className="text-sm text-white/80">Webhook URL</Label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Input
                type={showUrl ? 'text' : 'password'}
                value={webhookUrl}
                onChange={(e) => {
                  setWebhookUrl(e.target.value);
                  setHasChanges(true);
                }}
                placeholder="https://discord.com/api/webhooks/..."
                className="bg-white/10 border-white/15 text-white pr-10"
              />
              <button
                type="button"
                onClick={() => setShowUrl(!showUrl)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-white/60 hover:text-white/80"
              >
                {showUrl ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <p className="text-xs text-white/60">
            Create a webhook in your Discord server: Server Settings → Integrations → Webhooks
          </p>
        </div>

        {/* Information */}
        <div className="space-y-2">
          <p className="text-sm text-white/80">
            Discord integration allows:
          </p>
          <ul className="text-xs text-white/60 space-y-1 list-disc list-inside">
            <li>Share AI predictions to a dedicated channel</li>
            <li>Milestone unlock celebrations</li>
            <li>Track your prediction accuracy publicly</li>
            <li>Team coaching and analysis sharing</li>
          </ul>
        </div>

        {/* Security Notice */}
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 mt-0.5" />
            <p className="text-amber-400 text-xs">
              <strong>Security:</strong> Your webhook URL is stored locally and never sent to external servers except Discord.
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2 pt-2 border-t border-white/10">
          <Button
            onClick={handleTest}
            disabled={!webhookUrl || isTesting}
            variant="outline"
            className="flex-1 border-white/15 hover:bg-white/10"
          >
            <Send className="w-4 h-4 mr-2" />
            {isTesting ? 'Sending...' : 'Test Webhook'}
          </Button>
          <Button
            onClick={handleSave}
            disabled={!hasChanges || saveStatus === 'saving'}
            className="flex-1 bg-purple-600 hover:bg-purple-500 min-w-[140px]"
          >
            {saveStatus === 'saving' ? (
              <span className="flex items-center gap-2 animate-pulse font-mono text-[10px]">
                SYNCING_TO_DB...
              </span>
            ) : saveStatus === 'saved' ? (
              <span className="flex items-center gap-2 font-bold text-[10px] uppercase">
                ✅ Securely Synced
              </span>
            ) : (
              'Save Settings'
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
