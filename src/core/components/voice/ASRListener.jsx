import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useASRRecorder } from '@core/hooks/useASRRecorder';
import ASRDebugPanel from './ASRDebugPanel';

const getFlag = (key, defaultValue = false) => {
  if (typeof localStorage === 'undefined') return defaultValue;
  return localStorage.getItem(key) === 'true';
};

export default function ASRListener() {
  const [asrEnabled, setAsrEnabled] = useState(() => getFlag('asr_enabled', false));
  const [debugEnabled, setDebugEnabled] = useState(() => getFlag('asr_debug', false));
  const [state, setState] = useState('idle');
  const [lastResult, setLastResult] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === 'asr_enabled') setAsrEnabled(event.newValue === 'true');
      if (event.key === 'asr_debug') setDebugEnabled(event.newValue === 'true');
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  useASRRecorder({
    enabled: asrEnabled,
    onTranscript: (res) => {
      const enriched = { ...res, ts: Date.now() };
      setLastResult(enriched);
      setError(null);
      if (debugEnabled) {
        const preview = enriched.transcript?.slice(0, 80) || '';
        toast.success(preview ? `ASR: ${preview}` : 'ASR transcript received');
      }
    },
    onError: (err) => {
      setError(err);
      if (debugEnabled) {
        toast.error(`ASR error: ${err.message || err}`);
      }
    },
    onStateChange: setState,
  });

  if (!debugEnabled) return null;

  return <ASRDebugPanel state={state} result={lastResult} error={error} />;
}
