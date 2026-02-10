// electron/steam/SteamManager.js
// Manages Steam integration and authentication
// Ported to CommonJS

const path = require('path');
const crypto = require('crypto');
const express = require('express');
const { getSteamAuthConfig } = require('./steamConfig.cjs');
const { steamFetch, fetchPlayerSummaries } = require('./steamFetch.cjs');

// Guard electron imports for non-electron environments (e.g. backend process)
let BrowserWindow, ipcMain;
if (process.versions.electron) {
  try {
    const electron = require('electron');
    BrowserWindow = electron.BrowserWindow;
    ipcMain = electron.ipcMain;
  } catch (e) {
    console.warn('[SteamManager] Failed to load electron modules - probably running in a worker or utility process without electron access.');
  }
}

class SteamManager {
  constructor() {
    this.config = null;
    this.server = null;
    this.authStates = new Map();
    this.currentUser = null;
    
    // Auth cleanup interval
    setInterval(() => {
      const now = Date.now();
      for (const [state, entry] of this.authStates.entries()) {
        if (now - entry.createdAt > 10 * 60 * 1000) {
          this.authStates.delete(state);
        }
      }
    }, 60 * 1000).unref();
  }

  initialize() {
    this.config = getSteamAuthConfig();
    // NOTE: The auth server is now handled by the backend process (api.js) on port 9999.
    // SteamManager no longer starts its own Express server to avoid port collision.
    // The steam-auth.js passport integration in the backend handles all auth routes.
    console.log('[SteamManager] Initialized. Auth handled by backend on port 9999.');
  }

  startAuthServer() {
    if (this.server) return;
    
    const app = express();
    const port = this.config.port || 9999;

    app.get('/api/auth/steam/login', (req, res) => {
      const state = crypto.randomBytes(16).toString('hex');
      this.authStates.set(state, { createdAt: Date.now() });
      
      const params = new URLSearchParams({
        'openid.ns': 'http://specs.openid.net/auth/2.0',
        'openid.mode': 'checkid_setup',
        'openid.return_to': `${this.config.returnUrl}?state=${state}`,
        'openid.realm': this.config.realm,
        'openid.identity': 'http://specs.openid.net/auth/2.0/identifier_select',
        'openid.claimed_id': 'http://specs.openid.net/auth/2.0/identifier_select'
      });
      
      res.redirect(`https://steamcommunity.com/openid/login?${params.toString()}`);
    });

    const handleSteamCallback = async (req, res) => {
      try {
        const query = req.query;
        const state = query.state;
        
        if (!this.authStates.has(state)) {
          return res.send('Invalid state. Please try again.');
        }
        this.authStates.delete(state);

        const verifyParams = new URLSearchParams({
          ...query,
          'openid.mode': 'check_authentication'
        });

        const response = await fetch('https://steamcommunity.com/openid/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: verifyParams.toString()
        });

        const text = await response.text();
        if (!text.includes('is_valid:true')) {
          return res.send('Fail: Steam validation failed.');
        }

        const claimedId = query['openid.claimed_id'];
        const steamIdMatch = claimedId.match(/\/(?:id|profiles)\/(\d+)/);
        if (!steamIdMatch) {
          return res.send('Fail: Invalid SteamID format.');
        }

        const steamId64 = steamIdMatch[1];
        const profileRes = await fetchPlayerSummaries(this.config.apiKey, [steamId64]);
        
        if (profileRes.ok && profileRes.data.response.players.length > 0) {
          this.currentUser = profileRes.data.response.players[0];
          res.redirect(`/auth/steam/success?steam_id=${steamId64}`);
        } else {
          res.send('Fail: Could not fetch profile summary.');
        }
      } catch (err) {
        console.error('[SteamManager] Callback error:', err);
        res.status(500).send('Internal Server Error');
      }
    };

    app.get('/api/auth/steam/callback', handleSteamCallback);
    app.get('/auth/steam/return', handleSteamCallback);

    app.get('/api/steam/current-user', (req, res) => {
      if (this.currentUser) {
        res.json({ success: true, user: this.currentUser });
      } else {
        res.status(401).json({ success: false, error: 'Not logged in' });
      }
    });

    this.server = app.listen(port, () => {
      console.log(`[SteamManager] Auth server listening on port ${port}`);
    }).on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.warn(`[SteamManager] Port ${port} is already in use. Assuming server is already running or managed elsewhere.`);
      } else {
        console.error(`[SteamManager] Failed to start auth server:`, err);
      }
    });
  }

  async getOwnedGames(steamId) {
    if (!this.config.apiKey) return { ok: false, error: 'No API Key' };
    const url = new URL('https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/');
    url.searchParams.append('key', this.config.apiKey);
    url.searchParams.append('steamid', steamId);
    url.searchParams.append('include_appinfo', 'true');
    url.searchParams.append('include_played_free_games', 'true');
    
    return steamFetch(url.toString(), { cacheKey: `games:${steamId}`, cacheTtl: 3600000 });
  }

  async getAchievements(steamId, appId) {
    if (!this.config.apiKey) return { ok: false, error: 'No API Key' };
    const url = new URL('https://api.steampowered.com/ISteamUserStats/GetPlayerAchievements/v1/');
    url.searchParams.append('key', this.config.apiKey);
    url.searchParams.append('steamid', steamId);
    url.searchParams.append('appid', appId);
    url.searchParams.append('l', 'english');
    
    return steamFetch(url.toString(), { cacheKey: `achievements:${steamId}:${appId}`, cacheTtl: 600000 });
  }
  getCurrentUser() {
    return this.currentUser;
  }
}

const steamManager = new SteamManager();
module.exports = steamManager;
