import './App.css'
import Pages from "@/pages/index.jsx"
import { Toaster } from "@/components/ui/toaster"
import ASRListener from "@/components/voice/ASRListener"
import VoiceCoachManager from "@/components/voice/VoiceCoachManager"
import ObserverAudioService from "@/components/telemetry/ObserverAudioService"
import ReplayOverlay from "@/components/telemetry/ReplayOverlay"
import { AdapterControllerProvider } from "./context/AdapterControllerContext.jsx"

function App() {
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