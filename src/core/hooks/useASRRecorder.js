import { useEffect, useRef, useState } from 'react';
import { transcribeAudio, getASRConfig } from '@/lib/asrClient';

const getStored = (key, fallback = null) => {
  if (typeof localStorage === 'undefined') return fallback;
  const value = localStorage.getItem(key);
  return value ?? fallback;
};

const getBool = (key, defaultValue = false) => {
  const val = getStored(key, defaultValue ? 'true' : 'false');
  return String(val) === 'true';
};

export function useASRRecorder({ enabled = false, onTranscript, onError, onStateChange } = {}) {
  const [state, setState] = useState('idle');
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const streamRef = useRef(null);
  const recordingStartedAt = useRef(null);

  useEffect(() => {
    const emitState = (next) => {
      setState(next);
      onStateChange?.(next);
    };

    if (!enabled) {
      emitState('idle');
      return undefined;
    }

    if (typeof window === 'undefined' || !navigator?.mediaDevices) {
      onError?.(new Error('ASR not supported: mediaDevices unavailable'));
      emitState('error');
      return undefined;
    }

    const selectedInput = getStored('audio_input_device', 'default');
    const constraints = {
      audio: {
        deviceId: selectedInput && selectedInput !== 'default' ? { exact: selectedInput } : undefined,
      },
    };

    const stopStream = () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };

    const cleanupRecorder = () => {
      if (mediaRecorderRef.current) {
        mediaRecorderRef.current.onstop = null;
        mediaRecorderRef.current.ondataavailable = null;
      }
      mediaRecorderRef.current = null;
      chunksRef.current = [];
      recordingStartedAt.current = null;
      emitState('idle');
    };

    const handleStopAndTranscribe = async () => {
      const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
      chunksRef.current = [];
      const durationMs = recordingStartedAt.current ? Date.now() - recordingStartedAt.current : null;
      emitState('sending');

      try {
        const vadEnabled = getBool('asr_vad_enabled', false);
        const settings = getASRConfig();
        const result = await transcribeAudio(blob, {
          model: settings.model,
          language: settings.language,
          vad: vadEnabled,
        });

        onTranscript?.({ ...result, durationMs });
        emitState('idle');
      } catch (err) {
        onError?.(err);
        emitState('error');
        emitState('idle');
      }
    };

    const startRecording = async () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') return;
      try {
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        streamRef.current = stream;
        const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
        chunksRef.current = [];
        recordingStartedAt.current = Date.now();

        recorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) {
            chunksRef.current.push(event.data);
          }
        };

        recorder.onstop = handleStopAndTranscribe;
        recorder.start();
        mediaRecorderRef.current = recorder;
        emitState('recording');
      } catch (err) {
        onError?.(err);
        emitState('error');
      }
    };

    const stopRecording = () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      stopStream();
    };

    const handlePTTActivated = () => {
      startRecording();
    };

    const handlePTTDeactivated = () => {
      if (mediaRecorderRef.current) {
        stopRecording();
      }
    };

    window.addEventListener('ptt-activated', handlePTTActivated);
    window.addEventListener('ptt-deactivated', handlePTTDeactivated);

    return () => {
      window.removeEventListener('ptt-activated', handlePTTActivated);
      window.removeEventListener('ptt-deactivated', handlePTTDeactivated);
      stopRecording();
      cleanupRecorder();
    };
  }, [enabled, onTranscript, onError, onStateChange]);

  return { state };
}
