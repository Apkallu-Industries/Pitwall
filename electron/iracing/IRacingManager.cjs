// electron/iracing/IRacingManager.js
// Manages iRacing authentication and profile data
// Supports both OAuth2 (recommended) and Legacy auth (until Dec 2025)

const crypto = require('crypto');
const express = require('express');
const path = require('path');

// Guard electron imports
let BrowserWindow, app;
if (process.versions.electron) {
  try {
    const electron = require('electron');
    BrowserWindow = electron.BrowserWindow;
    app = electron.app;
  } catch (e) {
    console.warn('[IRacingManager] Electron modules not available');
  }
}

const fs = require('fs');
const os = require('os');

const IRACING_AUTH_URL = 'https://members-ng.iracing.com/auth';
const IRACING_DATA_URL = 'https://members-ng.iracing.com/data';
const OAUTH_AUTHORIZE_URL = 'https://oauth.iracing.com/oauth2/authorize';
const OAUTH_TOKEN_URL = 'https://oauth.iracing.com/oauth2/token';
const IRACING_LOGIN_URL = 'https://oauth.iracing.com/';
const CALLBACK_PORT = 9998;

class IRacingManager {
  constructor() {
    this.currentUser = null;
    this.sessionCookie = null;
    this.accessToken = null;
    this.refreshToken = null;
    this.authServer = null;
    this.authStates = new Map();
    this.config = {
      clientId: null, // Set via configure() when OAuth client registered
      redirectUri: `http://localhost:${CALLBACK_PORT}/auth/iracing/callback`,
      lapFilesPath: null // Path to iRacing OLAP/BLAP lap files directory
    };

    this.configPath = null;
    if (app) {
      // Legacy path - held for one-time migration check in main.cjs
      this.legacyConfigPath = path.join(app.getPath('userData'), 'iracing_config.json');
      this.loadConfig();
    }

    // Auth state cleanup
    setInterval(() => {
      const now = Date.now();
      for (const [state, entry] of this.authStates.entries()) {
        if (now - entry.createdAt > 10 * 60 * 1000) {
          this.authStates.delete(state);
        }
      }
    }, 60 * 1000).unref();
  }

  /**
   * Configure OAuth client (optional - for OAuth2 flow)
   */
  configure(options = {}) {
    let changed = false;
    if (options.clientId !== undefined && options.clientId !== this.config.clientId) {
      this.config.clientId = options.clientId;
      changed = true;
    }

    if (options.lapFilesPath !== undefined && options.lapFilesPath !== this.config.lapFilesPath) {
      this.config.lapFilesPath = options.lapFilesPath;
      changed = true;
    }

    if (changed) {
      this.saveConfig();
    }

    console.log(`[IRacingManager] Configured: OAuth=${!!this.config.clientId}, LapFilesPath=${!!this.config.lapFilesPath}`);
  }

  /**
   * Load configuration from file
   */
  loadConfig() {
    if (!this.legacyConfigPath || !fs.existsSync(this.legacyConfigPath)) return;
    try {
      const data = JSON.parse(fs.readFileSync(this.legacyConfigPath, 'utf-8'));
      if (data.clientId) this.config.clientId = data.clientId;
      console.log('[IRacingManager] Legacy config loaded from disk (Migration ready)');
    } catch (err) {
      console.error('[IRacingManager] Failed to load legacy config:', err.message);
    }
  }

  /**
   * Save configuration to file
   */
  saveConfig() {
    // Deprecated: Now managed via global.json in Launcher/Main
    console.log('[IRacingManager] saveConfig called (Skipped - now managed via global.json)');
  }

  /**
   * Initialize and start callback server
   */
  initialize() {
    this.startCallbackServer();
    console.log('[IRacingManager] Initialized');
  }

  /**
   * Start local callback server for OAuth redirects
   */
  startCallbackServer() {
    if (this.authServer) return;

    const app = express();

    // OAuth callback
    app.get('/auth/iracing/callback', async (req, res) => {
      await this.handleOAuthCallback(req, res);
    });

    // Legacy auth callback
    app.get('/auth/iracing/legacy/callback', async (req, res) => {
      await this.handleLegacyCallback(req, res);
    });

    // Success page
    app.get('/auth/iracing/success', (req, res) => {
      res.send(`
        <!DOCTYPE html>
        <html>
        <head><title>iRacing Login Success</title></head>
        <body style="background:#1a1a2e;color:#fff;font-family:sans-serif;text-align:center;padding-top:100px;">
          <h1>✅ iRacing Login Successful!</h1>
          <p>You can close this window.</p>
          <script>setTimeout(() => window.close(), 2000);</script>
        </body>
        </html>
      `);
    });

    this.authServer = app.listen(CALLBACK_PORT, () => {
      console.log(`[IRacingManager] Callback server on port ${CALLBACK_PORT}`);
    }).on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.warn(`[IRacingManager] Port ${CALLBACK_PORT} in use`);
      }
    });
  }

  /**
   * Hash password for legacy auth (SHA256)
   */
  hashPassword(email, password) {
    const input = password + email.toLowerCase();
    const hash = crypto.createHash('sha256').update(input).digest('base64');
    return hash;
  }

  /**
   * Login with legacy auth (email/password)
   */
  async loginLegacy(email, password) {
    try {
      const hashedPassword = this.hashPassword(email, password);

      const response = await fetch(IRACING_AUTH_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: email,
          password: hashedPassword
        })
      });

      if (!response.ok) {
        const text = await response.text();
        return { success: false, error: `Auth failed: ${response.status} - ${text}` };
      }

      // Get session cookie
      const cookies = response.headers.get('set-cookie');
      if (cookies) {
        this.sessionCookie = cookies;
      }

      const data = await response.json();

      if (data.authcode) {
        // Fetch member info
        const profile = await this.fetchMemberInfo();
        if (profile.success) {
          this.currentUser = profile.data;
          return { success: true, user: this.currentUser };
        }
      }

      return { success: false, error: 'Authentication failed' };

    } catch (err) {
      console.error('[IRacingManager] Legacy login error:', err);
      return { success: false, error: err.message };
    }
  }

  /**
   * Login with captured browser cookies
   */
  async loginWithCookies(cookieString) {
    try {
      this.sessionCookie = cookieString;
      console.log('[IRacingManager] Using captured cookies for profile fetch');

      // Fetch member info using the session cookies
      const profile = await this.fetchMemberInfo();

      if (profile.success) {
        this.currentUser = profile.data;
        console.log('[IRacingManager] Login successful:', this.currentUser.displayName);
        return { success: true, user: this.currentUser };
      }

      return { success: false, error: profile.error || 'Failed to fetch profile' };

    } catch (err) {
      console.error('[IRacingManager] Cookie login error:', err);
      return { success: false, error: err.message };
    }
  }

  /**
   * Start OAuth2 login flow
   */
  startOAuthLogin() {
    // Generate PKCE verifier and challenge
    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto.createHash('sha256')
      .update(codeVerifier).digest('base64url');

    const state = crypto.randomBytes(16).toString('hex');
    this.authStates.set(state, {
      createdAt: Date.now(),
      codeVerifier
    });

    const params = new URLSearchParams({
      client_id: this.config.clientId || 'YOUR_CLIENT_ID', // Placeholder if not set
      redirect_uri: this.config.redirectUri,
      response_type: 'code',
      scope: 'iracing.auth iracing.data',
      state: state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256'
    });

    const clientId = this.config.clientId || '';
    if (!clientId || clientId === 'YOUR_CLIENT_ID') {
      return {
        success: false,
        error: 'CLIENT_ID_NOT_CONFIGURED',
        message: 'No OAuth client ID configured. Please register your app at oauth.iracing.com or use the fallback login.'
      };
    }

    return {
      success: true,
      authUrl: `${OAUTH_AUTHORIZE_URL}?${params.toString()}`
    };
  }

  /**
   * Handle OAuth callback
   */
  async handleOAuthCallback(req, res) {
    const { code, state } = req.query;

    const authState = this.authStates.get(state);
    if (!authState) {
      return res.status(400).send('Invalid state');
    }
    this.authStates.delete(state);

    try {
      // Exchange code for tokens
      const tokenResponse = await fetch(OAUTH_TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          client_id: this.config.clientId,
          code: code,
          redirect_uri: this.config.redirectUri,
          code_verifier: authState.codeVerifier
        })
      });

      if (!tokenResponse.ok) {
        return res.status(400).send('Token exchange failed');
      }

      const tokens = await tokenResponse.json();
      this.accessToken = tokens.access_token;
      this.refreshToken = tokens.refresh_token;

      // Fetch member info
      const profile = await this.fetchMemberInfoOAuth();
      if (profile.success) {
        this.currentUser = profile.data;
        res.redirect('/auth/iracing/success');
      } else {
        res.status(500).send('Failed to fetch profile');
      }

    } catch (err) {
      console.error('[IRacingManager] OAuth callback error:', err);
      res.status(500).send('OAuth error');
    }
  }

  /**
   * Handle legacy auth callback
   */
  async handleLegacyCallback(req, res) {
    if (this.currentUser) {
      res.redirect('/auth/iracing/success');
    } else {
      res.status(401).send('Not authenticated');
    }
  }

  /**
   * Universal Data API Fetcher
   * Handles authentication (OAuth or Cookie) and Link redirection
   */
  async fetchData(endpoint, params = {}) {
    try {
      const url = new URL(`${IRACING_DATA_URL}/${endpoint}`);
      Object.keys(params).forEach(key => url.searchParams.append(key, params[key]));

      const headers = {};
      if (this.accessToken) {
        headers['Authorization'] = `Bearer ${this.accessToken}`;
      } else if (this.sessionCookie) {
        headers['Cookie'] = this.sessionCookie;
      } else {
        return { success: false, error: 'NOT_AUTHENTICATED' };
      }

      let response = await fetch(url.toString(), { headers });

      if (!response.ok) {
        return { success: false, error: `API Error: ${response.status}` };
      }

      let data = await response.json();

      // Handle "Link" redirection (S3 signed URL)
      if (data.link) {
        const linkResponse = await fetch(data.link); // No auth needed for signed links usually, but headers won't hurt
        if (!linkResponse.ok) return { success: false, error: 'Failed to follow data link' };
        data = await linkResponse.json();
      }

      return { success: true, data };
    } catch (err) {
      console.error(`[IRacingManager] Error fetching ${endpoint}:`, err.message);
      return { success: false, error: err.message };
    }
  }

  /**
   * Fetch member info using session cookie (legacy)
   */
  async fetchMemberInfo() {
    const result = await this.fetchData('member/info');
    if (result.success) {
      result.data = this.normalizeProfile(result.data);
    }
    return result;
  }

  /**
   * Fetch member info using OAuth token
   */
  async fetchMemberInfoOAuth() {
    return this.fetchMemberInfo();
  }

  /**
   * Fetch career stats for the logged-in member
   */
  async fetchCareerStats() {
    if (!this.currentUser) return { success: false, error: 'NOT_LOGGED_IN' };
    return await this.fetchData('stats/member_career', { cust_id: this.currentUser.custId });
  }

  /**
   * Fetch member summary (recent activity, etc.)
   */
  async fetchMemberSummary() {
    if (!this.currentUser) return { success: false, error: 'NOT_LOGGED_IN' };
    return await this.fetchData('stats/member_summary', { cust_id: this.currentUser.custId });
  }

  /**
   * Normalize profile data to consistent format
   */
  normalizeProfile(raw) {
    const licenses = (raw.licenses || []).map(lic => ({
      category: this.getCategoryName(lic.category_id),
      categoryId: lic.category_id,
      iRating: lic.irating || 0,
      safetyRating: (lic.safety_rating / 100).toFixed(2),
      licenseClass: this.getLicenseClass(lic.license_level),
      licenseLevel: lic.license_level
    }));

    return {
      custId: raw.cust_id,
      displayName: raw.display_name,
      memberSince: raw.member_since,
      lastLogin: raw.last_login,
      licenses: licenses,
      // Primary iRating (Road category preferred)
      primaryIRating: licenses.find(l => l.categoryId === 2)?.iRating ||
        licenses[0]?.iRating || 0
    };
  }

  getCategoryName(id) {
    const categories = { 1: 'Oval', 2: 'Road', 3: 'Dirt Oval', 4: 'Dirt Road', 5: 'Sports Car' };
    return categories[id] || 'Unknown';
  }

  getLicenseClass(level) {
    if (level >= 20) return 'A';
    if (level >= 16) return 'B';
    if (level >= 12) return 'C';
    if (level >= 8) return 'D';
    return 'R';
  }

  /**
   * Determine coaching mode based on iRating
   * @param {number} iRating - Driver's primary iRating
   * @returns {'full' | 'targeted' | 'minimal'}
   */
  determineCoachingMode(iRating) {
    if (iRating < 1500) return 'full';      // Rookies/developing - full hand-holding
    if (iRating < 3000) return 'targeted';  // Competent - sector/setup focus
    return 'minimal';                        // Experienced - data-only, engineer mode
  }

  /**
   * Get complete driver context for Cathedral systems
   */
  getDriverContext() {
    if (!this.currentUser) return null;

    const primaryIRating = this.currentUser.primaryIRating || 0;
    const coachingMode = this.determineCoachingMode(primaryIRating);

    return {
      profile: this.currentUser,
      coachingMode,
      coachingModeDescription: this.getCoachingModeDescription(coachingMode),
      lastUpdated: Date.now()
    };
  }

  getCoachingModeDescription(mode) {
    const descriptions = {
      full: 'Full coaching with driving fundamentals and encouraging guidance',
      targeted: 'Focused advice on sectors and setup optimization',
      minimal: 'Engineer mode - data deltas and key events only'
    };
    return descriptions[mode] || descriptions.targeted;
  }

  /**
   * Get current user profile
   */
  getProfile() {
    return this.currentUser;
  }

  /**
   * Check if logged in
   */
  isLoggedIn() {
    return !!this.currentUser;
  }

  /**
   * Logout
   */
  /**
   * Start Browser-based login (No Client ID required)
   */
  async startBrowserLogin() {
    if (!BrowserWindow) {
      return { success: false, error: 'Electron not available' };
    }

    console.log('[IRacingManager] Starting browser login flow...');

    return new Promise((resolve) => {
      const loginWindow = new BrowserWindow({
        width: 1000,
        height: 800,
        show: true,
        title: 'Log in to iRacing',
        autoHideMenuBar: true,
        backgroundColor: '#1f1f1f', // Dark background
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: true,
          sandbox: true
        }
      });

      const session = loginWindow.webContents.session;
      let foundCookie = false;
      let interval = null;

      const checkCookies = async () => {
        if (foundCookie) return;
        try {
          // Get ALL cookies to avoid domain filtering issues
          const cookies = await session.cookies.get({});

          // Look for the auth cookie
          const authCookie = cookies.find(c => c.name === 'irsso_members');
          const tokenCookie = cookies.find(c => c.name === 'authtoken_members');

          if (authCookie || tokenCookie) {
            foundCookie = true;
            console.log('[IRacingManager] Auth cookie found via browser!');

            // Construct cookie string for API calls (include everything to be safe)
            const cookieStr = cookies.map(c => `${c.name}=${c.value}`).join('; ');

            // Verify with a profile fetch
            const result = await this.loginWithCookies(cookieStr);

            if (result.success) {
              console.log('[IRacingManager] Browser login verified successfully');
              loginWindow.destroy(); // Force close
              resolve(result);
            } else {
              console.warn('[IRacingManager] Cookie found but validation failed:', result.error);
              foundCookie = false; // Retry
            }
          }
        } catch (err) {
          console.error('[IRacingManager] Cookie check failed:', err);
        }
      };

      // Poll cookies every second
      interval = setInterval(checkCookies, 1000);

      loginWindow.on('closed', async () => {
        if (interval) clearInterval(interval);

        if (!foundCookie) {
          console.log('[IRacingManager] Window closed without prior detection. Attempting last-ditch verification...');
          try {
            const cookies = await session.cookies.get({});
            const cookieStr = cookies.map(c => `${c.name}=${c.value}`).join('; ');
            const result = await this.loginWithCookies(cookieStr);
            if (result.success) {
              console.log('[IRacingManager] Closed-window verification SUCCESS!');
              resolve(result);
              return;
            }
          } catch (e) {
            console.error('Last ditch check failed', e);
          }
          resolve({ success: false, error: 'Login window closed without verification' });
        }
      });

      // Use legacy login page
      loginWindow.loadURL(IRACING_LOGIN_URL);
    });
  }

  logout() {
    this.currentUser = null;
    this.sessionCookie = null;
    this.accessToken = null;
    this.refreshToken = null;
    console.log('[IRacingManager] Logged out');
  }
}

const iracingManager = new IRacingManager();
module.exports = iracingManager;
