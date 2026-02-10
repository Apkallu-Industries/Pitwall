import './App.css'
import { useEffect } from 'react'
import Pages from "@/pages/index.jsx"
import { Toaster } from "@core/components/ui/toaster"
import ASRListener from "@core/components/voice/ASRListener"
import VoiceCoachManager from "@core/components/voice/VoiceCoachManager"
import ObserverAudioService from "@core/components/telemetry/ObserverAudioService"
import ReplayOverlay from "@core/components/telemetry/ReplayOverlay"
import { AdapterControllerProvider } from "./context/AdapterControllerContext.jsx"

function App() {
  useEffect(() => {
    const syncVoiceSettings = async () => {
      if (!window.electronAPI?.invoke) return;
      try {
        const result = await window.electronAPI.invoke('app:getGlobalConfig');
        if (result?.success && result.config?.voice) {
          const v = result.config.voice;
          if (typeof v.apiKey === 'string' && v.apiKey.trim().length > 0) {
            localStorage.setItem('elevenlabs_api_key', v.apiKey.trim());
          }
          if (typeof v.voiceId === 'string' && v.voiceId.trim().length > 0) {
            localStorage.setItem('tts_voice_id', v.voiceId.trim());
          }
        }
      } catch (_err) {
        // Silent fail; TTS will fallback to local values if present
      }
    };

    syncVoiceSettings();
  }, []);

  return (
    <AdapterControllerProvider>
      <Pages />
      <ASRListener />
      <VoiceCoachManager />
      <ObserverAudioService />
      <ReplayOverlay />
      <Toaster />
    </AdapterControllerProvider>
  )
}

export default App 