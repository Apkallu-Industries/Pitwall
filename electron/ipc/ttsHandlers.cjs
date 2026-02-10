/**
 * TTS IPC Handlers — Piper TTS integration
 * Bridges frontend ttsClient.js ↔ backend piper-tts.cjs
 */
const { ipcMain } = require('electron');

function registerTTSHandlers() {
  let piperTTS = null;

  function getPiper() {
    if (!piperTTS) {
      piperTTS = require('../../backend/services/piper-tts.cjs');
    }
    return piperTTS;
  }

  // Synthesize text → base64 WAV audio
  ipcMain.handle('tts:piper:synthesize', async (_event, options = {}) => {
    try {
      const piper = getPiper();
      const { text, voice, speed } = options;
      if (!text) return { success: false, error: 'No text provided' };
      const audio = await piper.synthesizeBase64(text, { voice, speed });
      return { success: true, audio };
    } catch (err) {
      console.error('[TTS IPC] Piper synthesize failed:', err.message);
      return { success: false, error: err.message };
    }
  });

  // Get Piper installation/readiness status
  ipcMain.handle('tts:piper:status', async () => {
    try {
      const piper = getPiper();
      return piper.getStatus();
    } catch (err) {
      return { installed: false, ready: false, error: err.message };
    }
  });

  // Install Piper binary + voice models
  ipcMain.handle('tts:piper:install', async () => {
    try {
      const piper = getPiper();
      await piper.installPiper();
      return { success: true, status: piper.getStatus() };
    } catch (err) {
      console.error('[TTS IPC] Piper install failed:', err.message);
      return { success: false, error: err.message };
    }
  });

  console.log('[IPC] ✅ TTS handlers registered (piper:synthesize, piper:status, piper:install)');
}

module.exports = { registerTTSHandlers };
