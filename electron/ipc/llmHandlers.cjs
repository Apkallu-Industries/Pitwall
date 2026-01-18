// electron/ipc/llmHandlers.js
// Ported to CommonJS

const { ipcMain } = require('electron');
const { getLLMService } = require('../services/llmService.cjs');

/**
 * Register all LLM-related IPC handlers
 */
function registerLLMHandlers() {
  const llmService = getLLMService();

  ipcMain.handle('llm:getConfig', async () => {
    try {
      const config = llmService.getConfig();
      return { success: true, data: config };
    } catch (error) {
      console.error('[IPC] llm:getConfig error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('llm:updateConfig', async (_event, config) => {
    try {
      await llmService.saveConfig(config);
      return { success: true };
    } catch (error) {
      console.error('[IPC] llm:updateConfig error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('llm:getProviders', async () => {
    try {
      const providers = llmService.getProviders();
      return { success: true, data: providers };
    } catch (error) {
      console.error('[IPC] llm:getProviders error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('llm:testConnection', async () => {
    try {
      const result = await llmService.testConnection();
      return result;
    } catch (error) {
      console.error('[IPC] llm:testConnection error:', error);
      return { success: false, connected: false, error: error.message };
    }
  });

  ipcMain.handle('llm:getModels', async () => {
    try {
      const models = await llmService.getAvailableModels();
      return { success: true, data: models };
    } catch (error) {
      console.error('[IPC] llm:getModels error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('llm:chat', async (_event, messages, options) => {
    try {
      const response = await llmService.chat(messages, options);
      return { success: true, data: response };
    } catch (error) {
      console.error('[IPC] llm:chat error:', error);
      return { success: false, error: error.message };
    }
  });

  console.log('[IPC] LLM handlers registered');
}

module.exports = { registerLLMHandlers };
