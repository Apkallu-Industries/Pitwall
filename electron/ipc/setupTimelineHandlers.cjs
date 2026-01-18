// electron/ipc/setupTimelineHandlers.js
// Ported to CommonJS

const { ipcMain } = require('electron');
const setupTimelineRepository = require('../database/repositories/setupTimelineRepository.cjs');

const IPC_CHANNELS = {
  TIMELINE_RECORD: 'setupTimeline:record',
  TIMELINE_GET_SESSION: 'setupTimeline:getSession',
  TIMELINE_GET_DRIVER: 'setupTimeline:getDriver',
  TIMELINE_GET_TRACK_CAR: 'setupTimeline:getTrackCar',
  TIMELINE_ANALYZE_PATTERNS: 'setupTimeline:analyzePatterns',
  TIMELINE_GET_DNA_INSIGHTS: 'setupTimeline:getDNAInsights',
  TIMELINE_DELETE_SESSION: 'setupTimeline:deleteSession'
};

function registerSetupTimelineHandlers() {
  ipcMain.handle(IPC_CHANNELS.TIMELINE_RECORD, async (_event, eventData) => {
    try {
      const result = await setupTimelineRepository.recordEvent(eventData);
      return { success: true, data: result };
    } catch (error) {
      console.error('[IPC] Timeline record error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.TIMELINE_GET_SESSION, async (_event, sessionId, options) => {
    try {
      const timeline = await setupTimelineRepository.getSessionTimeline(sessionId, options);
      return { success: true, data: timeline };
    } catch (error) {
      console.error('[IPC] Get session timeline error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.TIMELINE_GET_DRIVER, async (_event, steamId, options) => {
    try {
      const timeline = await setupTimelineRepository.getDriverTimeline(steamId, options);
      return { success: true, data: timeline };
    } catch (error) {
      console.error('[IPC] Get driver timeline error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.TIMELINE_GET_TRACK_CAR, async (_event, trackName, carName, options) => {
    try {
      const timeline = await setupTimelineRepository.getTrackCarTimeline(trackName, carName, options);
      return { success: true, data: timeline };
    } catch (error) {
      console.error('[IPC] Get track/car timeline error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.TIMELINE_ANALYZE_PATTERNS, async (_event, sessionId) => {
    try {
      const patterns = await setupTimelineRepository.analyzePatterns(sessionId);
      return { success: true, data: patterns };
    } catch (error) {
      console.error('[IPC] Analyze patterns error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.TIMELINE_GET_DNA_INSIGHTS, async (_event, steamId) => {
    try {
      const insights = await setupTimelineRepository.getDNAInsights(steamId);
      return { success: true, data: insights };
    } catch (error) {
      console.error('[IPC] Get DNA insights error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.TIMELINE_DELETE_SESSION, async (_event, sessionId) => {
    try {
      const count = await setupTimelineRepository.deleteSessionTimeline(sessionId);
      return { success: true, data: { deletedCount: count } };
    } catch (error) {
      console.error('[IPC] Delete session timeline error:', error);
      return { success: false, error: error.message };
    }
  });

  console.log('[IPC] Setup Timeline handlers registered');
}

module.exports = { registerSetupTimelineHandlers };
