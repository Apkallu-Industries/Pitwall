import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@core/components/ui/card";
import { Label } from "@core/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@core/components/ui/select";
import { Button } from "@core/components/ui/button";
import { Switch } from "@core/components/ui/switch";
import { Badge } from "@core/components/ui/badge";
import { Mic, Volume2, RefreshCw, Keyboard, Gamepad2, Circle } from 'lucide-react';
import { toast } from 'sonner';

export default function AudioDeviceSettings() {
  const [audioInputs, setAudioInputs] = useState([]);
  const [audioOutputs, setAudioOutputs] = useState([]);
  const [selectedInput, setSelectedInput] = useState(localStorage.getItem('audio_input_device') || 'default');
  const [selectedOutput, setSelectedOutput] = useState(localStorage.getItem('audio_output_device') || 'default');
  const [isLoading, setIsLoading] = useState(false);
  
  // Push-to-talk settings
  const [pttEnabled, setPttEnabled] = useState(localStorage.getItem('ptt_enabled') === 'true');
  const [pttKey, setPttKey] = useState(localStorage.getItem('ptt_key') || 'Space');
  const [isRecordingKey, setIsRecordingKey] = useState(false);
  const [pttActive, setPttActive] = useState(false);
  const recordingTimeoutRef = useRef(null);

  const loadDevices = async () => {
    setIsLoading(true);
    try {
      // Request microphone permission
      await navigator.mediaDevices.getUserMedia({ audio: true });
      
      const devices = await navigator.mediaDevices.enumerateDevices();
      
      const inputs = devices.filter(device => device.kind === 'audioinput');
      const outputs = devices.filter(device => device.kind === 'audiooutput');
      
      setAudioInputs(inputs);
      setAudioOutputs(outputs);
      
      toast.success('Audio devices loaded');
    } catch (error) {
      toast.error('Failed to load audio devices: ' + error.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDevices();
    
    // Listen for device changes
    navigator.mediaDevices.addEventListener('devicechange', loadDevices);
    return () => {
      navigator.mediaDevices.removeEventListener('devicechange', loadDevices);
    };
  }, []);

  // Push-to-talk keyboard/gamepad listener
  useEffect(() => {
    if (!pttEnabled) return;

    const handleKeyDown = (e) => {
      if (isRecordingKey) {
        e.preventDefault();
        const key = e.code || e.key;
        setPttKey(key);
        localStorage.setItem('ptt_key', key);
        setIsRecordingKey(false);
        toast.success(`Push-to-talk key set: ${key}`);
        if (recordingTimeoutRef.current) {
          clearTimeout(recordingTimeoutRef.current);
        }
        return;
      }

      if (e.code === pttKey || e.key === pttKey) {
        if (!pttActive) {
          setPttActive(true);
          window.dispatchEvent(new CustomEvent('ptt-activated'));
        }
      }
    };

    const handleKeyUp = (e) => {
      if (e.code === pttKey || e.key === pttKey) {
        setPttActive(false);
        window.dispatchEvent(new CustomEvent('ptt-deactivated'));
      }
    };

    // Gamepad support
    let gamepadInterval;
    if (pttEnabled) {
      gamepadInterval = setInterval(() => {
        const gamepads = navigator.getGamepads();
        for (const gamepad of gamepads) {
          if (gamepad) {
            // Check for button presses (button 0-15)
            for (let i = 0; i < gamepad.buttons.length; i++) {
              if (gamepad.buttons[i].pressed) {
                if (isRecordingKey) {
                  const buttonKey = `Gamepad_Button_${i}`;
                  setPttKey(buttonKey);
                  localStorage.setItem('ptt_key', buttonKey);
                  setIsRecordingKey(false);
                  toast.success(`Push-to-talk button set: Gamepad Button ${i}`);
                  if (recordingTimeoutRef.current) {
                    clearTimeout(recordingTimeoutRef.current);
                  }
                  return;
                }

                if (pttKey.startsWith('Gamepad_Button_') && pttKey === `Gamepad_Button_${i}`) {
                  if (!pttActive) {
                    setPttActive(true);
                    window.dispatchEvent(new CustomEvent('ptt-activated'));
                  }
                }
              } else {
                if (pttKey === `Gamepad_Button_${i}` && pttActive) {
                  setPttActive(false);
                  window.dispatchEvent(new CustomEvent('ptt-deactivated'));
                }
              }
            }
          }
        }
      }, 50);
    }

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      if (gamepadInterval) clearInterval(gamepadInterval);
    };
  }, [pttEnabled, pttKey, isRecordingKey, pttActive]);

  const handleInputChange = (deviceId) => {
    setSelectedInput(deviceId);
    localStorage.setItem('audio_input_device', deviceId);
    toast.success('Microphone updated');
  };

  const handleOutputChange = (deviceId) => {
    setSelectedOutput(deviceId);
    localStorage.setItem('audio_output_device', deviceId);
    toast.success('Speaker updated');
  };

  const handlePttToggle = (enabled) => {
    setPttEnabled(enabled);
    localStorage.setItem('ptt_enabled', enabled);
    if (enabled) {
      toast.success('Push-to-talk enabled');
    } else {
      toast.info('Push-to-talk disabled');
      setPttActive(false);
    }
  };

  const startRecordingKey = () => {
    setIsRecordingKey(true);
    toast.info('Press any key or gamepad button...');
    
    recordingTimeoutRef.current = setTimeout(() => {
      setIsRecordingKey(false);
      toast.error('Timeout - key recording cancelled');
    }, 10000);
  };

  const cancelRecording = () => {
    setIsRecordingKey(false);
    if (recordingTimeoutRef.current) {
      clearTimeout(recordingTimeoutRef.current);
    }
    toast.info('Key recording cancelled');
  };

  return (
    <Card className="bg-white/5/50 border-white/10">
      <CardHeader>
        <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
          <Volume2 className="w-5 h-5 text-cyan-500" />
          Audio Devices
        </CardTitle>
        <CardDescription className="text-white/80">
          Select your microphone and speaker devices
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Microphone Selection */}
        <div className="space-y-2">
          <Label className="text-white/80 text-sm flex items-center gap-2">
            <Mic className="w-4 h-4 text-cyan-500" />
            Microphone
          </Label>
          <Select value={selectedInput} onValueChange={handleInputChange}>
            <SelectTrigger className="bg-white/10 border-white/15 text-white">
              <SelectValue placeholder="Select microphone" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="default">Default Microphone</SelectItem>
              {audioInputs.map((device) => (
                <SelectItem key={device.deviceId} value={device.deviceId}>
                  {device.label || `Microphone ${device.deviceId.slice(0, 8)}`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Speaker Selection */}
        <div className="space-y-2">
          <Label className="text-white/80 text-sm flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-cyan-500" />
            Speakers
          </Label>
          <Select value={selectedOutput} onValueChange={handleOutputChange}>
            <SelectTrigger className="bg-white/10 border-white/15 text-white">
              <SelectValue placeholder="Select speakers" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="default">Default Speakers</SelectItem>
              {audioOutputs.map((device) => (
                <SelectItem key={device.deviceId} value={device.deviceId}>
                  {device.label || `Speaker ${device.deviceId.slice(0, 8)}`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Refresh Button */}
        <Button
          onClick={loadDevices}
          disabled={isLoading}
          variant="outline"
          className="w-full border-white/15 text-white hover:bg-white/10"
        >
          {isLoading ? (
            <>
              <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
              Loading...
            </>
          ) : (
            <>
              <RefreshCw className="w-4 h-4 mr-2" />
              Refresh Devices
            </>
          )}
        </Button>

        {/* Push-to-Talk Settings */}
        <div className="space-y-3 pt-4 border-t border-white/10">
          <div className="flex items-center justify-between">
            <Label className="text-white/80 text-sm flex items-center gap-2">
              <Mic className="w-4 h-4 text-purple-500" />
              Push-to-Talk
            </Label>
            <Switch
              checked={pttEnabled}
              onCheckedChange={handlePttToggle}
            />
          </div>

          {pttEnabled && (
            <div className="space-y-3 pl-6 border-l-2 border-purple-500/30">
              <div className="flex items-center gap-2">
                <Badge 
                  variant="outline" 
                  className={`${pttActive ? 'bg-green-500/20 text-green-400 border-green-500/30' : 'bg-white/10 text-white/80 border-white/15'} flex items-center gap-1`}
                >
                  <Circle className={`w-2 h-2 ${pttActive ? 'fill-green-400' : 'fill-zinc-600'}`} />
                  {pttActive ? 'Active' : 'Inactive'}
                </Badge>
                <Badge variant="outline" className="bg-purple-500/10 text-purple-400 border-purple-500/30 flex items-center gap-1">
                  {pttKey.startsWith('Gamepad_') ? (
                    <>
                      <Gamepad2 className="w-3 h-3" />
                      {pttKey.replace('Gamepad_Button_', 'Btn ')}
                    </>
                  ) : (
                    <>
                      <Keyboard className="w-3 h-3" />
                      {pttKey}
                    </>
                  )}
                </Badge>
              </div>

              {isRecordingKey ? (
                <div className="space-y-2">
                  <Button
                    onClick={cancelRecording}
                    className="w-full bg-amber-600 hover:bg-amber-700 animate-pulse"
                  >
                    <Keyboard className="w-4 h-4 mr-2" />
                    Listening... (Press any key/button)
                  </Button>
                  <p className="text-xs text-amber-400 text-center">
                    Press a keyboard key or gamepad button to bind
                  </p>
                </div>
              ) : (
                <Button
                  onClick={startRecordingKey}
                  variant="outline"
                  className="w-full border-purple-500/30 text-purple-400 hover:bg-purple-500/10"
                >
                  <Keyboard className="w-4 h-4 mr-2" />
                  Change Push-to-Talk Key
                </Button>
              )}

              <div className="text-xs text-white/60 space-y-1">
                <p>• Hold the assigned key/button to activate microphone</p>
                <p>• Works with keyboard keys and gamepad buttons</p>
                <p>• Release to deactivate</p>
              </div>
            </div>
          )}
        </div>

        <div className="text-xs text-white/60 space-y-1 mt-4 pt-4 border-t border-white/10">
          <p>• Microphone is used for voice commands (future feature)</p>
          <p>• Speakers are used for TTS audio playback</p>
          <p>• Changes are saved automatically</p>
        </div>
      </CardContent>
    </Card>
  );
}