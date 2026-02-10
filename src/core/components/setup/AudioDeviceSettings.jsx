import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@core/components/ui/card";
import { Label } from "@core/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@core/components/ui/select";
import { Button } from "@core/components/ui/button";
import { Switch } from "@core/components/ui/switch";
import { Badge } from "@core/components/ui/badge";
import { Mic, Volume2, RefreshCw, Keyboard, Gamepad2, Circle, Play } from 'lucide-react';
import { toast } from 'sonner';

// Test audio function to verify speaker output
const testAudioOutput = async (deviceId) => {
  try {
    // Create a simple test tone using Web Audio API
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    
    // If a specific device is selected, we need to use an Audio element approach
    // Web Audio API doesn't support setSinkId directly on AudioContext
    if (deviceId && deviceId !== 'default' && deviceId !== '') {
      // Create a short beep audio blob for device-specific playback
      const sampleRate = 44100;
      const duration = 0.5;
      const frequency = 440; // A4 note
      const numSamples = sampleRate * duration;
      const buffer = audioContext.createBuffer(1, numSamples, sampleRate);
      const channelData = buffer.getChannelData(0);
      
      for (let i = 0; i < numSamples; i++) {
        // Generate a pleasant beep with fade in/out
        const t = i / sampleRate;
        const envelope = Math.min(t * 20, 1) * Math.min((duration - t) * 20, 1);
        channelData[i] = Math.sin(2 * Math.PI * frequency * t) * 0.3 * envelope;
      }
      
      // Convert to WAV blob
      const wavBlob = audioBufferToWav(buffer);
      const audioUrl = URL.createObjectURL(wavBlob);
      const audio = new Audio(audioUrl);
      
      if (audio.setSinkId) {
        await audio.setSinkId(deviceId);
      }
      
      audio.onended = () => URL.revokeObjectURL(audioUrl);
      await audio.play();
    } else {
      // Use default device with Web Audio API
      gainNode.connect(audioContext.destination);
      oscillator.frequency.value = 440;
      gainNode.gain.value = 0.3;
      oscillator.start();
      
      // Fade out and stop
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
      setTimeout(() => {
        oscillator.stop();
        audioContext.close();
      }, 500);
    }
    
    toast.success('Test audio played!');
  } catch (error) {
    console.error('Test audio failed:', error);
    toast.error('Audio test failed: ' + error.message);
  }
};

// Helper to convert AudioBuffer to WAV Blob
const audioBufferToWav = (buffer) => {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const format = 1; // PCM
  const bitDepth = 16;
  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;
  const data = buffer.getChannelData(0);
  const dataLength = data.length * bytesPerSample;
  const bufferLength = 44 + dataLength;
  const arrayBuffer = new ArrayBuffer(bufferLength);
  const view = new DataView(arrayBuffer);
  
  // WAV header
  const writeString = (offset, string) => {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  };
  
  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, format, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeString(36, 'data');
  view.setUint32(40, dataLength, true);
  
  // Write audio data
  let offset = 44;
  for (let i = 0; i < data.length; i++) {
    const sample = Math.max(-1, Math.min(1, data[i]));
    view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7FFF, true);
    offset += 2;
  }
  
  return new Blob([arrayBuffer], { type: 'audio/wav' });
};

export default function AudioDeviceSettings({ compact = false }) {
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
  const lastPttPressRef = useRef(0);
  const pttActiveRef = useRef(false); // mirror for polling loop (avoids stale closures)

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

    // Helper: activate PTT (idempotent)
    const activatePtt = () => {
      lastPttPressRef.current = performance.now();
      if (!pttActiveRef.current) {
        pttActiveRef.current = true;
        setPttActive(true);
        window.dispatchEvent(new CustomEvent('ptt-activated'));
      }
    };

    // Helper: deactivate PTT (with debounce guard)
    const deactivatePtt = () => {
      if (pttActiveRef.current) {
        const elapsed = performance.now() - lastPttPressRef.current;
        if (elapsed > 120) {
          pttActiveRef.current = false;
          setPttActive(false);
          window.dispatchEvent(new CustomEvent('ptt-deactivated'));
        }
      }
    };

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
        activatePtt();
      }
    };

    const handleKeyUp = (e) => {
      if (e.code === pttKey || e.key === pttKey) {
        // Keyboard releases are reliable, deactivate immediately
        pttActiveRef.current = false;
        setPttActive(false);
        window.dispatchEvent(new CustomEvent('ptt-deactivated'));
      }
    };

    // Gamepad polling — uses refs so no stale closure issues
    let gamepadInterval;
    gamepadInterval = setInterval(() => {
      const gamepads = navigator.getGamepads();
      for (const gamepad of gamepads) {
        if (!gamepad) continue;
        for (let i = 0; i < gamepad.buttons.length; i++) {
          const isPressed = gamepad.buttons[i].pressed || gamepad.buttons[i].value > 0.5;
          const btnKey = `Gamepad_Button_${i}`;

          if (isPressed) {
            if (isRecordingKey) {
              setPttKey(btnKey);
              localStorage.setItem('ptt_key', btnKey);
              setIsRecordingKey(false);
              toast.success(`Push-to-talk button set: Gamepad Button ${i}`);
              if (recordingTimeoutRef.current) {
                clearTimeout(recordingTimeoutRef.current);
              }
              return;
            }

            if (pttKey === btnKey) {
              activatePtt();
            }
          } else if (pttKey === btnKey) {
            deactivatePtt();
          }
        }
      }
    }, 30); // 30ms for smoother tracking

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      if (gamepadInterval) clearInterval(gamepadInterval);
    };
  }, [pttEnabled, pttKey, isRecordingKey]);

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

  const innerContent = (
    <div className={compact ? 'space-y-3' : 'space-y-4'}>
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

        {/* Test Audio Button */}
        <Button
          onClick={() => testAudioOutput(selectedOutput)}
          variant="outline"
          className="w-full border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/10"
        >
          <Play className="w-4 h-4 mr-2" />
          Test Audio Output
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

        {!compact && <div className="text-xs text-white/60 space-y-1 mt-4 pt-4 border-t border-white/10">
          <p>• Microphone is used for voice commands (future feature)</p>
          <p>• Speakers are used for TTS audio playback</p>
          <p>• Changes are saved automatically</p>
        </div>}
      </div>
  );

  if (compact) {
    return innerContent;
  }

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
      <CardContent>
        {innerContent}
      </CardContent>
    </Card>
  );
}