import React, { useState, useEffect } from 'react';
import { electronAPI } from '@shared/utils/electron-api-wrapper';

function LLMSettings() {
  const [config, setConfig] = useState(null);
  const [providers, setProviders] = useState([]);
  const [models, setModels] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState(null);
  const [testing, setTesting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [hardwareProfile, setHardwareProfile] = useState(null);
  const [recommendedConfig, setRecommendedConfig] = useState(null);
  const [saveStatus, setSaveStatus] = useState(null); // 'saving', 'saved', 'error'
  const [roster, setRoster] = useState({ advisor: null, coach: null, analyst: null, powerMode: false });

  useEffect(() => {
    loadSettings();
    loadPitCrewInfo();
  }, []);

  const loadPitCrewInfo = async () => {
    try {
      const profile = await electronAPI.getHardwareProfile();
      setHardwareProfile(profile);
      
      const rec = await electronAPI.getRecommendedConfig();
      setRecommendedConfig(rec);

      const rost = await electronAPI.getRoster();
      if (rost) setRoster(rost);
    } catch (e) {
      console.warn('Failed to load Pit Crew info:', e);
    }
  };

  const loadSettings = async () => {
    setLoading(true);
    try {
      // Load configuration
      const configResult = await electronAPI.llm.getConfig();
      if (configResult.success) {
        setConfig(configResult.data);
      }

      // Load providers
      const providersResult = await electronAPI.llm.getProviders();
      if (providersResult.success) {
        setProviders(providersResult.data);
      }

      // Scan for local models
      const localModels = await electronAPI.getAvailableLocalModels();
      if (localModels && localModels.length > 0) {
        setModels(localModels);
      }
    } catch (error) {
      console.error('Error loading LLM settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setConnectionStatus(null);
    
    try {
      const result = await electronAPI.llm.testConnection();
      setConnectionStatus(result);
      
      if (result.success && result.models) {
        setModels(result.models);
      }
    } catch (error) {
      setConnectionStatus({
        success: false,
        connected: false,
        error: error.message,
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSaveConfig = async () => {
    setSaveStatus('saving');
    try {
      await Promise.all([
        electronAPI.llm.updateConfig(config),
        electronAPI.setRoster(roster)
      ]);
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus(null), 3000);
    } catch (error) {
      setSaveStatus('error');
      alert(`Error saving configuration: ${error.message}`);
    }
  };

  const handleApplyRecommended = () => {
    if (!recommendedConfig?.recommended) return;
    
    setConfig({
      ...config,
      model: recommendedConfig.recommended.modelId,
      maxTokens: recommendedConfig.recommended.contextLength,
    });
    
    // Suggest immediate save
    setSaveStatus('saved');
    setTimeout(() => setSaveStatus(null), 2000);
  };

  const handleProviderChange = (providerId) => {
    const provider = providers.find(p => p.id === providerId);
    setConfig({
      ...config,
      provider: providerId,
      port: provider?.defaultPort || config.port,
    });
    setConnectionStatus(null);
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
          <p className="text-muted-foreground animate-pulse font-mono tracking-tight">Syncing Pit Crew Systems...</p>
        </div>
      </div>
    );
  }

  if (!config) {
    return <div className="p-8">Failed to load LLM settings</div>;
  }

  return (
    <div className="max-w-4xl mx-auto p-8 space-y-6 pb-32">
      <div className="flex items-center justify-between border-b border-border pb-6">
        <div>
          <h2 className="text-3xl font-bold tracking-tight mb-2 flex items-center gap-3">
            Local LLM Configuration
            {hardwareProfile && (
              <span className="text-[10px] px-2 py-0.5 bg-primary/20 text-primary border border-primary/30 rounded-sm uppercase tracking-widest font-mono">
                {hardwareProfile.tierConfig?.emoji} {hardwareProfile.tier} Tier
              </span>
            )}
          </h2>
          <p className="text-muted-foreground">
            Configure your local LLM provider for intelligent pit crew features
          </p>
        </div>
        
        {saveStatus === 'saving' && (
           <span className="text-xs flex items-center gap-2 text-cyan-500 animate-pulse font-mono">
             <div className="w-2 h-2 bg-cyan-500 rounded-full animate-ping"></div>
             WRITING_TO_DATABASE...
           </span>
        )}
        {saveStatus === 'saved' && (
           <span className="text-xs flex items-center gap-2 text-green-500 font-semibold animate-in fade-in slide-in-from-top-1">
             ✅ SETTINGS_PERSISTED
           </span>
        )}
      </div>

      {/* Recommended Configuration Card */}
      {recommendedConfig?.recommended && (
        <div className="bg-gradient-to-br from-primary/15 via-zinc-900/50 to-background border border-primary/30 rounded-xl p-6 shadow-2xl relative overflow-hidden group transition-all hover:border-primary/50">
          <div className="absolute -top-6 -right-6 opacity-5 group-hover:opacity-10 transition-opacity rotate-12">
             <span className="text-9xl">{hardwareProfile?.tierConfig?.emoji}</span>
          </div>
          
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-3">
              <h3 className="text-lg font-bold flex items-center gap-2 text-primary uppercase tracking-tighter">
                🔱 Specialized Recommendation
              </h3>
              <p className="text-sm text-white/80 leading-relaxed font-medium">
                {recommendedConfig.explanation}
              </p>
              <div className="flex flex-wrap gap-2 pt-2">
                 <div className="text-[10px] bg-black/40 border border-white/10 px-2 py-1 rounded font-mono">
                   <span className="opacity-50">MODEL:</span> {recommendedConfig.recommended.label}
                 </div>
                 <div className="text-[10px] bg-black/40 border border-white/10 px-2 py-1 rounded font-mono">
                   <span className="opacity-50">CONTEXT:</span> {recommendedConfig.recommended.contextLength}
                 </div>
                 <div className="text-[10px] bg-black/40 border border-white/10 px-2 py-1 rounded font-mono">
                   <span className="opacity-50">QUANT:</span> {recommendedConfig.recommended.quantization}
                 </div>
              </div>
            </div>
            
            <button
              onClick={handleApplyRecommended}
              className="px-6 py-4 bg-primary text-primary-foreground rounded-lg font-black uppercase tracking-tighter hover:brightness-110 active:scale-95 transition-all shadow-xl shadow-primary/20 flex items-center gap-3"
            >
              Apply Recommended Config
            </button>
          </div>
        </div>
      )}

      {/* Enable/Disable */}
      <div className="bg-white/5/40 border border-border rounded-lg p-6 hover:border-primary/20 transition-colors">
        <label className="flex items-center gap-4 cursor-pointer">
          <input
            type="checkbox"
            checked={config.enabled}
            onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
            className="w-5 h-5 accent-primary cursor-pointer border-white/20 bg-transparent rounded"
          />
          <div>
            <div className="font-bold text-white uppercase tracking-tight text-sm">Enable Pit Crew Intelligence Overlay</div>
            <div className="text-xs text-muted-foreground">
              Loads local models into VRAM/RAM for real-time race engineering and telemetry analysis.
            </div>
          </div>
        </label>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Provider Selection */}
        <div className="bg-white/5/40 border border-border rounded-lg p-6 space-y-4 shadow-sm">
          <h3 className="text-sm font-black flex items-center gap-2 tracking-widest text-white uppercase opacity-70">
            <span className="w-1 h-4 bg-primary rounded-full"></span>
            Provider Engine
          </h3>
          
          <div className="flex flex-col gap-3">
            {providers.map((provider) => (
              <button
                key={provider.id}
                onClick={() => handleProviderChange(provider.id)}
                className={`p-4 rounded-lg border transition-all text-left relative overflow-hidden ${
                  config.provider === provider.id
                    ? 'border-primary bg-primary/10 ring-1 ring-primary/30'
                    : 'border-white/5 bg-white/2 hover:border-white/20'
                }`}
              >
                {config.provider === provider.id && (
                  <div className="absolute top-2 right-2 text-primary font-bold text-xs uppercase tracking-tighter">Active</div>
                )}
                <div className="font-bold text-sm tracking-tight">{provider.name}</div>
                <div className="text-[10px] text-muted-foreground mt-1 uppercase font-mono">
                  Default Port: {provider.defaultPort}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Connection Settings */}
        <div className="bg-white/5/40 border border-border rounded-lg p-6 space-y-4 shadow-sm">
          <h3 className="text-sm font-black flex items-center gap-2 tracking-widest text-white uppercase opacity-70">
            <span className="w-1 h-4 bg-cyan-500 rounded-full"></span>
            Bridge Connection
          </h3>
          
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Host</label>
                <input
                  type="text"
                  value={config.host}
                  onChange={(e) => setConfig({ ...config, host: e.target.value })}
                  className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded focus:ring-1 focus:ring-primary focus:outline-none font-mono text-sm"
                  placeholder="localhost"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Port</label>
                <input
                  type="number"
                  value={config.port}
                  onChange={(e) => setConfig({ ...config, port: parseInt(e.target.value) })}
                  className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded focus:ring-1 focus:ring-primary focus:outline-none font-mono text-sm"
                  placeholder="1234"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                Direct Endpoint Override
              </label>
              <input
                type="text"
                value={config.customEndpoint || ''}
                onChange={(e) => setConfig({ ...config, customEndpoint: e.target.value })}
                className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded focus:ring-1 focus:ring-primary focus:outline-none font-mono text-[11px]"
                placeholder="http://100.64.239.96:1234/v1"
              />
            </div>

            <button
              onClick={handleTestConnection}
              disabled={testing}
              className="w-full px-4 py-2 border border-primary/40 text-primary rounded font-bold uppercase tracking-widest text-[10px] hover:bg-primary/10 disabled:opacity-50 transition-all active:scale-[0.98]"
            >
              {testing ? 'Probing Provider Socket...' : 'Ping Test Provider'}
            </button>
          </div>
        </div>
      </div>

      {/* Model Selection */}
      <div className="bg-white/5/40 border border-border rounded-lg p-6 space-y-4 shadow-sm">
        <h3 className="text-sm font-black flex items-center gap-2 tracking-widest uppercase opacity-70">
          <span className="w-1 h-4 bg-amber-500 rounded-full"></span>
          Model Intelligence Matrix
        </h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-1.5">
            <label className="block text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Base Model (Simple Mode)</label>
            <select
              value={config.model || ''}
              onChange={(e) => setConfig({ ...config, model: e.target.value })}
              className="w-full px-3 py-3 bg-black/40 border border-white/10 rounded focus:ring-2 focus:ring-primary/20 appearance-none shadow-sm font-medium"
            >
              <option value="">Select a pit crew model...</option>
              {models.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.registry?.label || model.id} {model.registry?.roles?.includes('orchestrator') ? '⭐' : ''}
                </option>
              ))}
            </select>
          </div>
          
          <div className="bg-black/20 px-4 py-3 rounded border border-white/5 flex flex-col justify-center">
            <div className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-1.5">Primary Persona</div>
            <div className="flex flex-wrap gap-1.5">
              {(models.find(m => m.id === config.model)?.registry?.roles || ['NONE_DETECTED']).map(role => (
                 <span key={role} className="text-[9px] px-2 py-0.5 bg-primary/10 border border-primary/20 text-primary rounded font-black uppercase tracking-tighter">
                   {role}
                 </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 🔱 Multi-Model Orchestrator (Power Mode) */}
      <div className="bg-white/5/40 border border-primary/30 rounded-lg p-6 space-y-6 shadow-2xl relative overflow-hidden group">
        <div className="flex items-center justify-between">
           <div>
             <h3 className="text-lg font-black text-primary uppercase tracking-tighter flex items-center gap-2">
               🔱 Multi-Model Orchestrator
             </h3>
             <p className="text-xs text-white/50 font-mono">POWER USER MODE: Assign specialized specialist AI to specific roles</p>
           </div>
           
           <div className="flex items-center gap-3 bg-black/40 px-4 py-2 rounded-full border border-white/10">
              <span className="text-[10px] font-bold text-white uppercase tracking-widest">{roster.powerMode ? 'Engaged' : 'Standby'}</span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input 
                  type="checkbox" 
                  checked={roster.powerMode} 
                  onChange={(e) => setRoster({...roster, powerMode: e.target.checked})}
                  className="sr-only peer" 
                />
                <div className="w-11 h-6 bg-white/30 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
              </label>
           </div>
        </div>

        {roster.powerMode ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-in fade-in slide-in-from-bottom-2">
            {[
              { id: 'advisor', label: 'Setup Engineer', icon: '🔧', role: 'advisor' },
              { id: 'coach', label: 'Race Coach', icon: '🎧', role: 'coach' },
              { id: 'analyst', label: 'Data Analyst', icon: '📊', role: 'analyst' }
            ].map(item => (
              <div key={item.id} className="space-y-2 bg-black/40 p-4 rounded-lg border border-white/5 hover:border-primary/20 transition-all">
                <label className="text-[10px] font-black text-primary uppercase tracking-widest flex items-center gap-2">
                  <span>{item.icon}</span> {item.label}
                </label>
                <select
                  value={roster[item.id] || ''}
                  onChange={(e) => setRoster({...roster, [item.id]: e.target.value})}
                  className="w-full bg-transparent border-b border-white/20 text-xs py-2 focus:outline-none focus:border-primary font-medium"
                >
                  <option value="">Default Backend</option>
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.registry?.label || m.id.split('/').pop()}
                    </option>
                  ))}
                </select>
                <div className="flex gap-1 pt-1 opacity-50">
                  {models.find(m => m.id === roster[item.id])?.registry?.roles?.map(r => (
                    <span key={r} className="text-[8px] px-1 bg-white/10 rounded uppercase">{r}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-8 border-2 border-dashed border-white/5 rounded-xl flex flex-col items-center justify-center gap-3 opacity-50 grayscale transition-all group-hover:grayscale-0">
             <div className="w-12 h-12 bg-white/5 rounded-full flex items-center justify-center text-2xl">⚡</div>
             <p className="text-xs font-mono text-center max-w-sm">Enable Power Mode to hand-pick high-parameter models for specialized pit crew roles.</p>
          </div>
        )}
      </div>

      {/* Persistence Bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-black/90 backdrop-blur-xl border-t border-white/10 p-5 z-50 shadow-[0_-10px_40px_rgba(0,0,0,0.5)]">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
             <div className="w-10 h-10 rounded-lg bg-primary/20 border border-primary/30 flex items-center justify-center shadow-inner">
               <span className="text-xl">🛡️</span>
             </div>
             <div>
               <div className="text-sm font-black text-white uppercase tracking-tight">Cathedral Profile Synchronizer</div>
               <div className="text-[10px] text-primary/80 font-mono tracking-widest uppercase animate-pulse">Ready for Database Write</div>
             </div>
          </div>
          
          <div className="flex gap-4">
            <button
              onClick={loadSettings}
              className="px-6 py-2.5 bg-white/10 text-white/70 rounded font-bold uppercase tracking-widest text-[11px] hover:bg-white/30 transition-colors border border-white/5"
            >
              Discard Changes
            </button>
            <button
              onClick={handleSaveConfig}
              className="px-8 py-2.5 bg-cyan-600 text-white rounded font-black uppercase tracking-widest text-[11px] hover:bg-cyan-500 shadow-[0_0_20px_rgba(8,145,178,0.3)] active:scale-95 transition-all flex items-center gap-2"
            >
              Securely Write & Sync to DB
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LLMSettings;
