import './App.css'
import Pages from "@/pages/index.jsx"
import { Toaster } from "@core/components/ui/toaster"
import ASRListener from "@core/components/voice/ASRListener"
import VoiceCoachManager from "@core/components/voice/VoiceCoachManager"
import ObserverAudioService from "@core/components/telemetry/ObserverAudioService"
import ReplayOverlay from "@core/components/telemetry/ReplayOverlay"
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