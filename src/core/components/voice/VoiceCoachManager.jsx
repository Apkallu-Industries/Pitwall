import React, { useEffect, useRef } from 'react';
import electronAPI from '@shared/utils/electron-api-wrapper';
import { toast } from 'sonner';

/**
 * VoiceCoachManager
 * Listens for 'voice:speak' events from the backend and handles:
 * 1. Audio playback (ElevenLabs TTS)
 * 2. Visual toast notifications
 */
export default function VoiceCoachManager() {
  const audioRef = useRef(new Audio());

  useEffect(() => {
    if (!electronAPI.isElectron) return;

    const unsubscribe = electronAPI.on('voice:speak', (data) => {
      console.log('[VoiceCoachManager] 🗣️ Received voice payload:', data.text);

      if (!data) return;

      // 1. Show Visual Toast
      if (data.text) {
        toast.info(data.text, {
          description: "Cathedral Voice Coach",
          duration: 8000,
          position: 'top-right'
        });
      }

      // 2. Play Audio if available
      if (data.audio) {
        try {
          // 🔈 Stop any currently playing audio first
          audioRef.current.pause();
          audioRef.current.currentTime = 0;

          // Apply selected speaker device
          const deviceId = localStorage.getItem('audio_output_device');
          if (deviceId && deviceId !== 'default' && audioRef.current.setSinkId) {
            audioRef.current.setSinkId(deviceId).catch(err => {
              console.error('[VoiceCoachManager] Failed to set sink ID:', err);
            });
          }

          // Convert base64 to Blob for playback
          const byteCharacters = atob(data.audio);
          const byteNumbers = new Array(byteCharacters.length);
          for (let i = 0; i < byteCharacters.length; i++) {
            byteNumbers[i] = byteCharacters.charCodeAt(i);
          }
          const byteArray = new Uint8Array(byteNumbers);
          const blob = new Blob([byteArray], { type: 'audio/mpeg' });
          const url = URL.createObjectURL(blob);

          audioRef.current.src = url;
          audioRef.current.play().catch(err => {
            console.error('[VoiceCoachManager] Playback failed:', err);
          });
        } catch (err) {
          console.error('[VoiceCoachManager] Failed to process audio buffer:', err);
        }
      }
    });

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  return null; // Invisible component
}
