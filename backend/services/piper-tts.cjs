/**
 * piper-tts.cjs - Local Free TTS Engine (Piper)
 * 
 * Piper is a fast, local, neural TTS engine that runs on CPU.
 * This is the FREE fallback for users who don't have an ElevenLabs API key.
 * 
 * Architecture:
 *   1. Auto-downloads Piper binary + voice model on first use
 *   2. Synthesizes text → WAV via CLI subprocess
 *   3. Returns audio buffer (base64 or raw) 
 *   4. Zero cloud dependency, zero cost, ~200ms latency
 * 
 * Voice models used:
 *   - en_US-ryan-medium (male, authoritative — best for Pit Chief)
 *   - en_US-lessac-medium (neutral, clear — fallback)
 * 
 * Piper GitHub: https://github.com/rhasspy/piper
 */

const { execFile, spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');
const https = require('https');
const http = require('http');

// ═══════════════════════════════════════════════════════════════════════════════
// CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════════

const PIPER_VERSION = '2023.11.14-2';
const PLATFORM = process.platform; // 'win32', 'linux', 'darwin'
const ARCH = process.arch;         // 'x64', 'arm64'

// Where Piper lives on disk
const PIPER_DIR = path.join(os.homedir(), '.ddre', 'piper');
const PIPER_BIN = PLATFORM === 'win32'
  ? path.join(PIPER_DIR, 'piper.exe')
  : path.join(PIPER_DIR, 'piper');

// Voice models directory
const VOICES_DIR = path.join(PIPER_DIR, 'voices');

// Available voices (name → download info)
const VOICE_MODELS = {
  'ryan-medium': {
    name: 'Ryan (Medium)',
    description: 'Male, authoritative — ideal for Pit Chief',
    model: 'en_US-ryan-medium.onnx',
    config: 'en_US-ryan-medium.onnx.json',
    quality: 'medium',
    baseUrl: 'https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/en/en_US/ryan/medium/',
  },
  'lessac-medium': {
    name: 'Lessac (Medium)',
    description: 'Neutral, clear — good fallback',
    model: 'en_US-lessac-medium.onnx',
    config: 'en_US-lessac-medium.onnx.json',
    quality: 'medium',
    baseUrl: 'https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/en/en_US/lessac/medium/',
  },
  'hfc-male-medium': {
    name: 'HFC Male (Medium)',
    description: 'Male, calm — race engineer tone',
    model: 'en_US-hfc_male-medium.onnx',
    config: 'en_US-hfc_male-medium.onnx.json',
    quality: 'medium',
    baseUrl: 'https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/en/en_US/hfc_male/medium/',
  },
};

const DEFAULT_VOICE = 'ryan-medium';

// State
let isReady = false;
let isDownloading = false;
let currentVoice = DEFAULT_VOICE;
let downloadProgress = { stage: '', percent: 0 };

// ═══════════════════════════════════════════════════════════════════════════════
// DOWNLOAD HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

/**
 * Download a file with redirect following
 */
function downloadFile(url, destPath) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(destPath);
    const protocol = url.startsWith('https') ? https : http;

    const request = (currentUrl) => {
      protocol.get(currentUrl, { headers: { 'User-Agent': 'DDRE-PiperTTS/1.0' } }, (response) => {
        // Follow redirects
        if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
          file.close();
          fs.unlinkSync(destPath);
          return request(response.headers.location);
        }

        if (response.statusCode !== 200) {
          file.close();
          fs.unlinkSync(destPath);
          return reject(new Error(`Download failed: HTTP ${response.statusCode} for ${currentUrl}`));
        }

        const totalBytes = parseInt(response.headers['content-length'], 10) || 0;
        let downloaded = 0;

        response.on('data', (chunk) => {
          downloaded += chunk.length;
          if (totalBytes > 0) {
            downloadProgress.percent = Math.round((downloaded / totalBytes) * 100);
          }
        });

        response.pipe(file);
        file.on('finish', () => {
          file.close();
          resolve();
        });
      }).on('error', (err) => {
        file.close();
        if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
        reject(err);
      });
    };

    request(url);
  });
}

/**
 * Get the correct Piper release URL for this platform
 */
function getPiperReleaseUrl() {
  const base = `https://github.com/rhasspy/piper/releases/download/${PIPER_VERSION}`;
  
  if (PLATFORM === 'win32' && ARCH === 'x64') {
    return `${base}/piper_windows_amd64.zip`;
  }
  if (PLATFORM === 'linux' && ARCH === 'x64') {
    return `${base}/piper_linux_x86_64.tar.gz`;
  }
  if (PLATFORM === 'linux' && ARCH === 'arm64') {
    return `${base}/piper_linux_aarch64.tar.gz`;
  }
  if (PLATFORM === 'darwin' && ARCH === 'x64') {
    return `${base}/piper_macos_x64.tar.gz`;
  }
  if (PLATFORM === 'darwin' && ARCH === 'arm64') {
    return `${base}/piper_macos_aarch64.tar.gz`;
  }
  
  throw new Error(`Unsupported platform: ${PLATFORM}/${ARCH}`);
}

// ═══════════════════════════════════════════════════════════════════════════════
// SETUP & INSTALLATION
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Check if Piper is ready to use
 */
function isPiperReady() {
  return isReady && fs.existsSync(PIPER_BIN);
}

/**
 * Check if a specific voice model is downloaded
 */
function isVoiceDownloaded(voiceKey) {
  const voice = VOICE_MODELS[voiceKey];
  if (!voice) return false;
  const modelPath = path.join(VOICES_DIR, voice.model);
  const configPath = path.join(VOICES_DIR, voice.config);
  return fs.existsSync(modelPath) && fs.existsSync(configPath);
}

/**
 * Download and install Piper binary
 */
async function installPiper() {
  if (isDownloading) {
    console.log('[PiperTTS] Already downloading...');
    return;
  }

  isDownloading = true;
  downloadProgress = { stage: 'Downloading Piper binary...', percent: 0 };

  try {
    ensureDir(PIPER_DIR);
    ensureDir(VOICES_DIR);

    // Skip if binary already exists
    if (fs.existsSync(PIPER_BIN)) {
      console.log('[PiperTTS] Binary already exists, skipping download');
    } else {
      const releaseUrl = getPiperReleaseUrl();
      const archiveName = path.basename(releaseUrl);
      const archivePath = path.join(PIPER_DIR, archiveName);

      console.log(`[PiperTTS] Downloading Piper from ${releaseUrl}...`);
      downloadProgress.stage = 'Downloading Piper engine...';
      
      await downloadFile(releaseUrl, archivePath);
      
      console.log('[PiperTTS] Extracting...');
      downloadProgress.stage = 'Extracting Piper engine...';
      downloadProgress.percent = 0;

      // Extract based on file type
      if (archiveName.endsWith('.zip')) {
        // Windows: use PowerShell to extract
        await new Promise((resolve, reject) => {
          execFile('powershell', [
            '-NoProfile', '-Command',
            `Expand-Archive -Path '${archivePath}' -DestinationPath '${PIPER_DIR}' -Force`
          ], (err) => {
            if (err) reject(err);
            else resolve();
          });
        });

        // Piper extracts into a subfolder — move contents up
        const subDir = path.join(PIPER_DIR, 'piper');
        if (fs.existsSync(subDir) && fs.statSync(subDir).isDirectory()) {
          const files = fs.readdirSync(subDir);
          for (const f of files) {
            const src = path.join(subDir, f);
            const dest = path.join(PIPER_DIR, f);
            if (!fs.existsSync(dest)) {
              fs.renameSync(src, dest);
            }
          }
        }
      } else {
        // Linux/macOS: use tar
        await new Promise((resolve, reject) => {
          execFile('tar', ['-xf', archivePath, '-C', PIPER_DIR, '--strip-components=1'], (err) => {
            if (err) reject(err);
            else resolve();
          });
        });
      }

      // Cleanup archive
      if (fs.existsSync(archivePath)) fs.unlinkSync(archivePath);

      // Make binary executable on Unix
      if (PLATFORM !== 'win32' && fs.existsSync(PIPER_BIN)) {
        fs.chmodSync(PIPER_BIN, 0o755);
      }
    }

    // Download default voice model
    await downloadVoice(DEFAULT_VOICE);

    isReady = true;
    isDownloading = false;
    downloadProgress = { stage: 'Ready', percent: 100 };
    console.log('[PiperTTS] ✅ Piper TTS ready');
  } catch (err) {
    isDownloading = false;
    downloadProgress = { stage: `Error: ${err.message}`, percent: 0 };
    console.error('[PiperTTS] ❌ Installation failed:', err.message);
    throw err;
  }
}

/**
 * Download a voice model
 */
async function downloadVoice(voiceKey) {
  const voice = VOICE_MODELS[voiceKey];
  if (!voice) throw new Error(`Unknown voice: ${voiceKey}`);

  if (isVoiceDownloaded(voiceKey)) {
    console.log(`[PiperTTS] Voice '${voiceKey}' already downloaded`);
    return;
  }

  ensureDir(VOICES_DIR);
  downloadProgress.stage = `Downloading voice: ${voice.name}...`;
  downloadProgress.percent = 0;

  // Download model file
  const modelUrl = `${voice.baseUrl}${voice.model}`;
  const modelPath = path.join(VOICES_DIR, voice.model);
  console.log(`[PiperTTS] Downloading model: ${voice.model}...`);
  await downloadFile(modelUrl, modelPath);

  // Download config file
  const configUrl = `${voice.baseUrl}${voice.config}`;
  const configPath = path.join(VOICES_DIR, voice.config);
  console.log(`[PiperTTS] Downloading config: ${voice.config}...`);
  await downloadFile(configUrl, configPath);

  console.log(`[PiperTTS] ✅ Voice '${voiceKey}' downloaded`);
}

// ═══════════════════════════════════════════════════════════════════════════════
// SYNTHESIS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Synthesize text to WAV audio buffer using Piper
 * @param {string} text - Text to speak
 * @param {object} options - { voice, speed }
 * @returns {Promise<Buffer>} WAV audio data
 */
async function synthesize(text, options = {}) {
  const voiceKey = options.voice || currentVoice;
  const voice = VOICE_MODELS[voiceKey];

  if (!voice) throw new Error(`Unknown Piper voice: ${voiceKey}`);
  if (!isPiperReady()) throw new Error('Piper TTS not installed. Call installPiper() first.');
  if (!isVoiceDownloaded(voiceKey)) {
    await downloadVoice(voiceKey);
  }

  const modelPath = path.join(VOICES_DIR, voice.model);
  const configPath = path.join(VOICES_DIR, voice.config);

  // Piper outputs WAV to stdout when given text via stdin
  return new Promise((resolve, reject) => {
    const args = [
      '--model', modelPath,
      '--config', configPath,
      '--output-raw',   // Raw PCM (we'll wrap it, or use --output_file -)
    ];

    // Add length scale (speed) if specified — lower = faster
    if (options.speed) {
      args.push('--length-scale', String(options.speed));
    }

    // Use --output_file - for WAV to stdout
    args.pop(); // remove --output-raw
    args.push('--output_file', '-');

    const proc = spawn(PIPER_BIN, args, {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });

    const chunks = [];
    const errChunks = [];

    proc.stdout.on('data', (chunk) => chunks.push(chunk));
    proc.stderr.on('data', (chunk) => errChunks.push(chunk));

    proc.on('error', (err) => reject(new Error(`Piper process error: ${err.message}`)));
    proc.on('close', (code) => {
      if (code !== 0) {
        const stderr = Buffer.concat(errChunks).toString();
        return reject(new Error(`Piper exited with code ${code}: ${stderr}`));
      }
      resolve(Buffer.concat(chunks));
    });

    // Feed text via stdin
    proc.stdin.write(text);
    proc.stdin.end();
  });
}

/**
 * Synthesize and return base64-encoded audio (for IPC to frontend)
 */
async function synthesizeBase64(text, options = {}) {
  const wavBuffer = await synthesize(text, options);
  return wavBuffer.toString('base64');
}

// ═══════════════════════════════════════════════════════════════════════════════
// STATUS & CONFIG
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Get current Piper TTS status
 */
function getStatus() {
  return {
    installed: fs.existsSync(PIPER_BIN),
    ready: isReady,
    downloading: isDownloading,
    progress: downloadProgress,
    currentVoice,
    voicesDownloaded: Object.keys(VOICE_MODELS).filter(k => isVoiceDownloaded(k)),
    voicesAvailable: Object.entries(VOICE_MODELS).map(([key, v]) => ({
      id: key,
      name: v.name,
      description: v.description,
      downloaded: isVoiceDownloaded(key),
    })),
  };
}

/**
 * Set the active voice
 */
function setVoice(voiceKey) {
  if (!VOICE_MODELS[voiceKey]) throw new Error(`Unknown voice: ${voiceKey}`);
  currentVoice = voiceKey;
  console.log(`[PiperTTS] Voice set to: ${voiceKey}`);
}

/**
 * Initialize — check if already installed, auto-install if not
 */
async function init(autoInstall = false) {
  ensureDir(PIPER_DIR);
  ensureDir(VOICES_DIR);

  if (fs.existsSync(PIPER_BIN) && isVoiceDownloaded(DEFAULT_VOICE)) {
    isReady = true;
    console.log('[PiperTTS] ✅ Piper TTS found and ready');
    return true;
  }

  if (autoInstall) {
    console.log('[PiperTTS] Auto-installing Piper TTS...');
    await installPiper();
    return true;
  }

  console.log('[PiperTTS] Piper not installed. Call installPiper() to set up.');
  return false;
}

// ═══════════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════════════════

module.exports = {
  init,
  installPiper,
  downloadVoice,
  synthesize,
  synthesizeBase64,
  getStatus,
  setVoice,
  isPiperReady,
  isVoiceDownloaded,
  VOICE_MODELS,
  DEFAULT_VOICE,
};
