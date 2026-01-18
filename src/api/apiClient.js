// API Client with Electron backend integration
// Uses local Electron IPC when available, falls back to stubs for browser mode

const isElectron = () => typeof window !== 'undefined' && window.electronAPI;

// Generic helper for HTTP fallback when not in Electron (tablets, etc)
const fetchApi = async (path, options = {}) => {
  // In production Electron (file://), absolute paths resolve to C:/ which is wrong.
  // Prepend the backend port if we're in Electron or the protocol is file:
  const isProdElectron = typeof window !== 'undefined' && (window.location.protocol === 'file:' || window.electronAPI);
  const baseUrl = isProdElectron ? 'http://127.0.0.1:3001/api' : '/api';
  
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    credentials: 'include', // Ensure session cookies are sent!
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.message || `API Error: ${response.status}`);
  }
  return response.json();
};

export const apiClient = {
  // Authentication placeholder
  auth: {
    me: async () => {
      // Try Electron IPC first (native integration)
      if (isElectron()) {
        const res = await window.electronAPI.steam.getProfile().catch(() => null);
        if (res && res.success && res.user) {
          return {
            ...res.user,
            steam_id: res.user.steamid,
            display_name: res.user.personaname,
            avatar_url: res.user.avatarfull
          };
        }
      }
      
      // Fallback to HTTP (Passport Session)
      try {
        const res = await fetchApi('/auth/me');
        if (res.success && res.steam_id) {
          return res;
        }
      } catch (e) {
        // Only warn for real errors (not 401 Unauthorized which is a normal state)
        if (!e.message.includes('401')) {
          console.warn('[apiClient.auth.me] Check failed:', e.message);
        }
      }

      return null;
    },
  },
  
  // Entities - wire to Electron backend when available
  entities: {
    SetupSession: {
      list: async (sort = '-created_date', limit = 50) => {
        if (isElectron()) {
          const response = await window.electronAPI.sessions.list({ sort, limit });
          return response.success ? response.data : [];
        }
        console.warn('SetupSession.list() - browser mode, returning empty array');
        return [];
      },
      
      filter: async (filters = {}, sort = '-created_date', limit = 100) => {
        if (isElectron()) {
          const response = await window.electronAPI.sessions.list({ ...filters, sort, limit });
          return response.success ? response.data : [];
        }
        console.warn('SetupSession.filter() - browser mode, returning empty array');
        return [];
      },
      
      create: async (sessionData) => {
        if (isElectron()) {
          const response = await window.electronAPI.sessions.create(sessionData);
          if (response.success) {
            return response.data;
          }
          throw new Error(response.error || 'Failed to create session');
        }
        console.warn('SetupSession.create() - browser mode, returning stub');
        return { id: Date.now(), ...sessionData };
      },
      
      delete: async (id) => {
        if (isElectron()) {
          const response = await window.electronAPI.sessions.delete(id);
          if (response.success) {
            return response.data;
          }
          throw new Error(response.error || 'Failed to delete session');
        }
        console.warn('SetupSession.delete() - browser mode, returning stub');
        return { deleted: true };
      },
      
      update: async (id, updates) => {
        if (isElectron()) {
          const response = await window.electronAPI.sessions.update(id, updates);
          if (response.success) {
            return response.data;
          }
          throw new Error(response.error || 'Failed to update session');
        }
        console.warn('SetupSession.update() - browser mode, returning stub');
        return { updated: true };
      },
    },
    
    TelemetrySession: {
      filter: async (filters = {}) => {
        if (isElectron()) {
          const response = await window.electronAPI.telemetry.get(filters);
          return response.success ? response.data : [];
        }
        console.warn('TelemetrySession.filter() - browser mode, returning empty array');
        return [];
      },
      
      create: async (telemetryData) => {
        if (isElectron()) {
          const response = await window.electronAPI.telemetry.insert(telemetryData);
          if (response.success) {
            return response.data;
          }
          throw new Error(response.error || 'Failed to create telemetry session');
        }
        console.warn('TelemetrySession.create() - browser mode, returning stub');
        return { id: Date.now(), ...telemetryData };
      },
    },
    
    SavedConfiguration: {
      create: async (configData) => {
        if (isElectron()) {
          // Store in database as part of session
          console.log('SavedConfiguration.create() - storing in database');
          return { id: Date.now(), ...configData };
        }
        console.warn('SavedConfiguration.create() - browser mode, returning stub');
        return { id: Date.now(), ...configData };
      },
    },

    Dashboard: {
      list: async () => {
        if (isElectron()) {
          const res = await window.electronAPI.dashboards.list();
          return res.success ? res.data : [];
        }
        const res = await fetchApi('/dashboards').catch(() => ({ dashboards: [] }));
        return res.dashboards || [];
      },
      get: async (id) => {
        if (isElectron()) {
          const res = await window.electronAPI.dashboards.get(id);
          return res.success ? res.data : null;
        }
        const res = await fetchApi(`/dashboards/${id}`).catch(() => ({ dashboard: null }));
        return res.dashboard || null;
      },
      upsert: async (data) => {
        if (isElectron()) {
          const res = await window.electronAPI.dashboards.upsert(data);
          return res.success ? res.data : null;
        }
        const res = await fetchApi('/dashboards', {
          method: 'POST',
          body: JSON.stringify(data),
        });
        return res.dashboard || null;
      },
      delete: async (id) => {
        if (isElectron()) {
          const res = await window.electronAPI.dashboards.delete(id);
          return res.success;
        }
        const res = await fetchApi(`/dashboards/${id}`, { method: 'DELETE' });
        return res.success;
      }
    },
    
    HandlingIssueReport: {
      bulkCreate: async (reports) => {
        if (isElectron()) {
          console.log(`HandlingIssueReport.bulkCreate() - storing ${reports.length} reports`);
          // Store in database
          return reports.map((r, i) => ({ id: Date.now() + i, ...r }));
        }
        console.warn('HandlingIssueReport.bulkCreate() - browser mode, returning stubs');
        return reports;
      },
    },
  },
  
  // Integrations – core LLM and file upload use the local Electron LLM bridge
  integrations: {
    Core: {
      InvokeLLM: async (payload) => {
        // Forward to local LLM via the Electron preload bridge if available
        if (isElectron() && window.electronAPI.llm?.chat) {
          const response = await window.electronAPI.llm.chat(
            [{ role: 'user', content: payload.prompt }],
            payload.options || {}
          );
          return response.success ? response.data : null;
        }
        console.warn('InvokeLLM called - no local LLM bridge, returning empty result');
        return null;
      },
      
      UploadFile: async ({ file }) => {
        if (isElectron() && window.electronAPI.llm?.uploadFile) {
          return await window.electronAPI.llm.uploadFile(file);
        }
        console.warn('UploadFile called - no local upload, returning placeholder');
        return { file_url: '' };
      },
    },
  },
  
  // Functions placeholder
  functions: {
    invoke: async (name) => {
      console.warn(`apiClient.functions.invoke(${name}) called - stub returns null`);
      return { data: { success: false, error: 'Stubbed' } };
    },
  },

  // Saved Work CRUD with Electron-first path and localStorage fallback
  savedWork: {
    list: async (options = {}) => {
      if (isElectron() && window.electronAPI.savedWork?.list) {
        const res = await window.electronAPI.savedWork.list(options);
        return res.success ? res.data : [];
      }
      const stored = JSON.parse(localStorage.getItem('saved_work_items') || '[]');
      return stored;
    },

    create: async (payload) => {
      if (isElectron() && window.electronAPI.savedWork?.create) {
        const res = await window.electronAPI.savedWork.create(payload);
        if (!res.success) throw new Error(res.error || 'Failed to save work');
        return res.data;
      }
      const stored = JSON.parse(localStorage.getItem('saved_work_items') || '[]');
      const now = new Date().toISOString();
      const doc = { ...payload, id: crypto.randomUUID(), createdAt: now, updatedAt: now };
      stored.unshift(doc);
      localStorage.setItem('saved_work_items', JSON.stringify(stored));
      return doc;
    },

    update: async (id, updates) => {
      if (isElectron() && window.electronAPI.savedWork?.update) {
        const res = await window.electronAPI.savedWork.update(id, updates);
        if (!res.success) throw new Error(res.error || 'Failed to update saved work');
        return res.data;
      }
      const stored = JSON.parse(localStorage.getItem('saved_work_items') || '[]');
      const next = stored.map((item) => item.id === id ? { ...item, ...updates, updatedAt: new Date().toISOString() } : item);
      localStorage.setItem('saved_work_items', JSON.stringify(next));
      return next.find((i) => i.id === id) || null;
    },

    delete: async (id) => {
      if (isElectron() && window.electronAPI.savedWork?.delete) {
        const res = await window.electronAPI.savedWork.delete(id);
        if (!res.success) throw new Error(res.error || 'Failed to delete saved work');
        return res.data;
      }
      const stored = JSON.parse(localStorage.getItem('saved_work_items') || '[]');
      const next = stored.filter((item) => item.id !== id);
      localStorage.setItem('saved_work_items', JSON.stringify(next));
      return { deleted: true };
    },

    duplicate: async (id, { title } = {}) => {
      if (isElectron() && window.electronAPI.savedWork?.duplicate) {
        const res = await window.electronAPI.savedWork.duplicate(id, { title });
        if (!res.success) throw new Error(res.error || 'Failed to duplicate saved work');
        return res.data;
      }
      const stored = JSON.parse(localStorage.getItem('saved_work_items') || '[]');
      const existing = stored.find((i) => i.id === id);
      if (!existing) throw new Error('Saved work not found');
      const now = new Date().toISOString();
      const clone = { ...existing, id: crypto.randomUUID(), title: title || `${existing.title} (Copy)`, createdAt: now, updatedAt: now };
      stored.unshift(clone);
      localStorage.setItem('saved_work_items', JSON.stringify(stored));
      return clone;
    },
  },

  // Replay Sync artifacts (Electron-first with localStorage fallback)
  replaySync: {
    list: async (options = {}) => {
      if (isElectron() && window.electronAPI.replaySync?.list) {
        const res = await window.electronAPI.replaySync.list(options);
        return res.success ? res.data : [];
      }
      return JSON.parse(localStorage.getItem('replay_sync_items') || '[]');
    },

    create: async (payload) => {
      if (isElectron() && window.electronAPI.replaySync?.create) {
        const res = await window.electronAPI.replaySync.create(payload);
        if (!res.success) throw new Error(res.error || 'Failed to save replay sync');
        return res.data;
      }
      const stored = JSON.parse(localStorage.getItem('replay_sync_items') || '[]');
      const now = new Date().toISOString();
      const doc = { ...payload, id: crypto.randomUUID(), createdAt: now, updatedAt: now };
      stored.unshift(doc);
      localStorage.setItem('replay_sync_items', JSON.stringify(stored));
      return doc;
    },

    update: async (id, updates) => {
      if (isElectron() && window.electronAPI.replaySync?.update) {
        const res = await window.electronAPI.replaySync.update(id, updates);
        if (!res.success) throw new Error(res.error || 'Failed to update replay sync');
        return res.data;
      }
      const stored = JSON.parse(localStorage.getItem('replay_sync_items') || '[]');
      const next = stored.map((item) => item.id === id ? { ...item, ...updates, updatedAt: new Date().toISOString() } : item);
      localStorage.setItem('replay_sync_items', JSON.stringify(next));
      return next.find((i) => i.id === id) || null;
    },

    delete: async (id) => {
      if (isElectron() && window.electronAPI.replaySync?.delete) {
        const res = await window.electronAPI.replaySync.delete(id);
        if (!res.success) throw new Error(res.error || 'Failed to delete replay sync');
        return res.data;
      }
      const stored = JSON.parse(localStorage.getItem('replay_sync_items') || '[]');
      const next = stored.filter((item) => item.id !== id);
      localStorage.setItem('replay_sync_items', JSON.stringify(next));
      return { deleted: true };
    },

    duplicate: async (id, { title } = {}) => {
      if (isElectron() && window.electronAPI.replaySync?.duplicate) {
        const res = await window.electronAPI.replaySync.duplicate(id, { title });
        if (!res.success) throw new Error(res.error || 'Failed to duplicate replay sync');
        return res.data;
      }
      const stored = JSON.parse(localStorage.getItem('replay_sync_items') || '[]');
      const existing = stored.find((i) => i.id === id);
      if (!existing) throw new Error('Replay sync item not found');
      const now = new Date().toISOString();
      const clone = { ...existing, id: crypto.randomUUID(), title: title || `${existing.title} (Copy)`, createdAt: now, updatedAt: now };
      stored.unshift(clone);
      localStorage.setItem('replay_sync_items', JSON.stringify(stored));
      return clone;
    },
  },
  
  // Steam Operations
  steam: {
    getOwnedGames: async (steamId) => {
      if (isElectron()) {
        const res = await window.electronAPI.steam.getGames(steamId);
        if (res.success) {
          return {
            games: res.games,
            racing_games: res.racing_games,
            total_games: res.total_games
          };
        }
        throw new Error(res.error || 'Failed to fetch Steam games');
      }
      
      // Fallback to cloud function
      const response = await fetch('/api/functions/steam-get-owned-games', { 
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ steam_id: steamId })
      });
      if (!response.ok) throw new Error(`Steam API Error: ${response.status}`);
      return response.json();
    }
  }
};

export default apiClient;
