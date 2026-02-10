const { ipcMain } = require('electron');
const onboardingService = require('../services/onboardingService.cjs');

function registerOnboardingHandlers() {
  ipcMain.handle('onboarding:getStatus', async () => {
    try {
      const status = await onboardingService.getSovereignStatus();
      return {
        success: true,
        ...status
      };
    } catch (error) {
      console.error('[IPC] onboarding:getStatus error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('onboarding:launchLMStudio', async () => {
    try {
      return await onboardingService.launch();
    } catch (error) {
      console.error('[IPC] onboarding:launchLMStudio error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('onboarding:testAI', async (_event, modelId) => {
    try {
      // 1. Get current API status to see what's actually loaded
      const status = await onboardingService.getApiStatus();
      if (!status.online) return { success: false, error: 'LM Studio API is offline. Ensure "Local Server" is Started.' };

      const models = status.models;
      if (models.length === 0) return { success: false, error: 'API is online but no models are loaded in LM Studio.' };

      // 2. Determine which models to test
      // If a specific model was recommended, try that first. 
      // Otherwise, just try whatever is loaded.
      let modelsToTest = [];
      if (modelId) {
        const target = models.find(m => m.id === modelId);
        if (target) {
          modelsToTest.push(target);
          // Add others as fallback
          modelsToTest = modelsToTest.concat(models.filter(m => m.id !== modelId));
        } else {
          // ModelId not found in current API list, just try all available
          modelsToTest = models;
        }
      } else {
        modelsToTest = models;
      }

      console.log(`[IPC] onboarding:testAI testing ${modelsToTest.length} loaded models...`);

      // 3. Sequential test until one succeeds
      for (const model of modelsToTest) {
        try {
          console.log(`[IPC] Testing connectivity with: ${model.id}`);
          const response = await fetch('http://localhost:1234/v1/chat/completions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              model: model.id,
              messages: [{ role: 'user', content: 'Reply with ONLY: DDRE-OK' }],
              max_tokens: 10
            }),
            signal: AbortSignal.timeout(5000)
          });

          if (response.ok) {
            const data = await response.json();
            const content = data.choices?.[0]?.message?.content || '';
            if (content.toUpperCase().includes('DDRE-OK')) {
              console.log(`[IPC] Connectivity SUCCESS with ${model.id}`);
              return { success: true, modelId: model.id, content };
            }
          }
        } catch (e) {
          console.warn(`[IPC] Test failed for model ${model.id}:`, e.message);
        }
      }

      return {
        success: false,
        error: 'All loaded models failed the connectivity test. Ensure the model is fully loaded and responding in LM Studio.'
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  console.log('[IPC] Onboarding handlers registered');
}

module.exports = { registerOnboardingHandlers };
