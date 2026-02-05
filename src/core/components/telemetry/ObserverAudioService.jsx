import { useEffect } from 'react';
import { synthesizeWithElevenLabs, hasElevenLabsKey } from '@/lib/ttsClient';

/**
 * ObserverAudioService
 * 
 * "Silent Observer" Audio Feedback Layer.
 * Listens for backend IPC events ('voice:speak') and triggers TTS.
 * 
 * Logic:
 * 1. Listen for 'voice:speak'
 * 2. Try ElevenLabs TTS first (if configured)
 * 3. Fallback to Browser SpeechSynthesis
 * 4. Fallback to Silence (or log error)
 */
export default function ObserverAudioService() {
  useEffect(() => {
    const handleSpeak = async (payload) => {
      const text = payload?.text;
      if (!text) return;

      // 🔇 If backend already sent pre-synthesized audio, VoiceCoachManager handles it.
      // This prevents duplicate voice playback.
      if (payload.audio) {
        console.log('[ObserverAudio] Skipping - backend audio present (VoiceCoachManager handles)');
        return;
      }

      console.log('[ObserverAudio] 🗣️ Request:', text);

      // 1. Try ElevenLabs
      if (hasElevenLabsKey()) {
        try {
          console.log('[ObserverAudio] Attempting ElevenLabs...');
          const voiceId = localStorage.getItem('tts_voice_id') || undefined;
          const audioBlob = await synthesizeWithElevenLabs(text, voiceId);
          const audioUrl = URL.createObjectURL(audioBlob);
          const audio = new Audio(audioUrl);

          // Apply selected speaker device (use system default if not set)
          const deviceId = localStorage.getItem('audio_output_device');
          // Only set sinkId if user explicitly selected a non-default device
          // null, undefined, '', or 'default' = use system default (no sinkId call needed)
          if (deviceId && deviceId !== 'default' && deviceId !== '' && audio.setSinkId) {
            try {
              await audio.setSinkId(deviceId);
              console.log('[ObserverAudio] Using audio device:', deviceId);
            } catch (err) {
              console.warn('[ObserverAudio] Custom device failed, using system default:', err.message);
            }
          } else {
            console.log('[ObserverAudio] Using system default audio device');
          }

          audio.play();
          return;
        } catch (err) {
          console.error('[ObserverAudio] ElevenLabs failed, falling back:', err);
        }
      }

      // 2. Fallback to Browser Native TTS
      if ('speechSynthesis' in window) {
        console.log('[ObserverAudio] Using Browser TTS fallback');
        const utterance = new SpeechSynthesisUtterance(text);

        // Optional: tweak voice if available
        // const voices = window.speechSynthesis.getVoices();
        // utterance.voice = voices.find(v => v.lang.includes('en')) || null;

        window.speechSynthesis.speak(utterance);
      } else {
        console.warn('[ObserverAudio] No TTS capability found.');
      }
    };

    // Listen to IPC event (exposed via preload/electron.js wrapper)
    // We access the raw listener here as our wrapper might be limited, 
    // or we use the specific channel wrapper if available.
    // Based on `electron/main.cjs`, it broadcasts `IPC_CHANNELS.VOICE_SPEAK` ('voice:speak').

    // We'll use the window.electronAPI direct hook if available, 
    // assuming 'on' method is exposed or we use our wrapper.
    // Checking src/lib/electron.js... it has an 'on' method.

    let cleanup = () => { };

    if (window.electronAPI && window.electronAPI.on) {
      cleanup = window.electronAPI.on('voice:speak', (event, payload) => {
        handleSpeak(payload || event); // Payload might be directly passed or in object
      });
    }

    return () => {
      if (cleanup) cleanup();
    };
  }, []);

  return null; // Headless component
}
