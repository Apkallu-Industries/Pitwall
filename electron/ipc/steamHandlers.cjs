// electron/ipc/steamHandlers.js
// Ported to CommonJS

const { ipcMain, BrowserWindow } = require('electron');
const IPC_CHANNELS = require('../ipcChannels.cjs');
const steamManager = require('../steam/SteamManager.cjs');

function registerSteamHandlers() {
  ipcMain.handle(IPC_CHANNELS.STEAM_LOGIN, async () => {
    return new Promise((resolve) => {
      const loginWindow = new BrowserWindow({
        width: 800,
        height: 600,
        show: true,
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: true
        }
      });

      loginWindow.loadURL('http://localhost:9999/api/auth/steam/login');

      const handleMessage = (event, message) => {
        if (message && message.type === 'STEAM_AUTH_SUCCESS') {
          resolve({ success: true, user: message.user });
          loginWindow.close();
        }
      };

      loginWindow.webContents.on('ipc-message', handleMessage);
      
      loginWindow.on('closed', () => {
        resolve({ success: false, error: 'Window closed' });
      });

      const checkInterval = setInterval(() => {
        if (steamManager.currentUser) {
          clearInterval(checkInterval);
          resolve({ success: true, user: steamManager.currentUser });
          if (!loginWindow.isDestroyed()) loginWindow.close();
        }
      }, 500);
    });
  });

  ipcMain.handle(IPC_CHANNELS.STEAM_GET_PROFILE, async () => {
    return { success: !!steamManager.currentUser, user: steamManager.currentUser };
  });

  ipcMain.handle(IPC_CHANNELS.STEAM_GET_GAMES, async (_event, steamId) => {
    try {
      const id = steamId || steamManager.currentUser?.steamid;
      if (!id) return { success: false, error: 'No SteamID provided' };
      
      const res = await steamManager.getOwnedGames(id);
      if (res.ok) {
        const racingSimsMatch = [
          2399420, 805550, 244210, 365960, 299970, 266410, 
          284160, 2488620, 1849250, 211500, 378860
        ];
        
        const games = res.data.response.games || [];
        const racingGames = games.filter(g => racingSimsMatch.includes(g.appid));
        
        return { 
          success: true, 
          games: games,
          racing_games: racingGames,
          total_games: res.data.response.game_count 
        };
      }
      return { success: false, error: res.error };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.STEAM_GET_ACHIEVEMENTS, async (_event, appId, steamId) => {
    try {
      const id = steamId || steamManager.currentUser?.steamid;
      if (!id) return { success: false, error: 'No SteamID provided' };
      
      const res = await steamManager.getAchievements(id, appId);
      if (res.ok) {
        return { success: true, achievements: res.data.playerstats.achievements };
      }
      return { success: false, error: res.error };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.STEAM_SET_USER, async (_event, user) => {
    console.log('[SteamHandlers] Setting current user from frontend sync:', user?.personaname || user?.steam_id);
    steamManager.currentUser = user;
    return { success: true };
  });

  console.log('[IPC] Steam handlers registered');
}

module.exports = { registerSteamHandlers };
