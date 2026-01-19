import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { Cpu, Monitor, HardDrive, MousePointer2, Zap, Brain, ShieldCheck, Wifi, Activity } from 'lucide-react';
import { electronAPI } from '@shared/utils/electron-api-wrapper';

export default function RigProfile() {
  const [profile, setProfile] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [activeModel, setActiveModel] = useState(null);
  const [history, setHistory] = useState([]);
  const [achievements, setAchievements] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadInfo();
    const infoInterval = setInterval(loadInfo, 60000);
    
    let metricsTimeout;
    const runMetrics = async () => {
        await loadMetrics();
        // Dynamic Rate: 100ms if SDK active, else 5s
        const rate = (metrics?.moza) ? 100 : 5000;
        metricsTimeout = setTimeout(runMetrics, rate);
    };
    runMetrics();

    return () => {
      clearInterval(infoInterval);
      clearTimeout(metricsTimeout);
    };
  }, [metrics?.moza]); // Re-run effect when moza status changes to adjust rate

  const loadInfo = async () => {
    try {
      const [p, h, a, modelId] = await Promise.all([
        electronAPI.getHardwareProfile(),
        electronAPI.getRigHistory(),
        electronAPI.getRigAchievements(),
        electronAPI.getActiveModelId()
      ]);
      
      setProfile(p);
      setHistory(h || []);
      setAchievements(a || []);
      setActiveModel(modelId);
    } catch (e) {
      console.warn('RigProfile load failed:', e);
    } finally {
      setLoading(false);
    }
  };

  const loadMetrics = async () => {
    try {
      const m = await electronAPI.getLiveMetrics();
      if (m) setMetrics(m);
    } catch (e) {
      // Quietly fail metrics
    }
  };

  if (loading) return null;
  if (!profile) return null;

  const getRankColor = (rank) => {
    switch(rank?.toUpperCase()) {
      case 'SOVEREIGN': return 'from-purple-500 via-indigo-500 to-blue-500 hover:from-purple-400 hover:to-blue-400';
      case 'PLATINUM': return 'from-cyan-400 to-blue-500';
      case 'GOLD': return 'from-yellow-400 to-orange-500';
      case 'SILVER': return 'from-slate-300 to-slate-500';
      case 'BRONZE': return 'from-amber-600 to-amber-800';
      default: return 'from-white/50 to-white/30';
    }
  };

  const getLatencyQuality = (ms) => {
    if (!ms) return { text: 'Unknown', color: 'text-white/20' };
    if (ms < 50) return { text: 'ELITE', color: 'text-green-400' };
    if (ms < 150) return { text: 'NORMAL', color: 'text-cyan-400' };
    return { text: 'POOR', color: 'text-red-400' };
  };

  const AchievementIcon = ({ id, className }) => {
    switch(id) {
      case 'PEDAL_AWAKENING': return <MousePointer2 className={className} />;
      case 'TORQUE_UNLEASHED': return <Zap className={className} />;
      case 'SOVEREIGN_ASCENT': return <ShieldCheck className={className} />;
      case 'SILICON_POWER': return <Cpu className={className} />;
      default: return <Brain className={className} />;
    }
  };

  return (
    <Card className="bg-white/5/50 border-white/10 backdrop-blur overflow-hidden group">
      <CardHeader className="pb-3 border-b border-white/5 bg-white/2">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <CardTitle className="text-sm font-black text-white uppercase tracking-widest flex items-center gap-2">
              <Zap className="w-4 h-4 text-primary animate-pulse" />
              Pit Crew Rig Profile
            </CardTitle>
            <div className="flex items-center gap-2">
               <CardDescription className="text-[10px] text-white/50 uppercase font-mono flex items-center gap-2">
                 RANK: <span className="text-white/70">{profile.rank}</span>
                 <span className="opacity-20">|</span>
                 PC: <span className="text-white/70">T{profile.pcTier}</span>
                 <span className="opacity-20">|</span>
                 GEAR: <span className="text-white/70">T{profile.gearTier}</span>
               </CardDescription>
               <Badge variant="outline" className="h-4 px-1 text-[8px] border-white/10 bg-black/40 text-white/40">
                  {Math.round((profile.confidence || 0) * 100)}% CONFIDENCE
               </Badge>
            </div>
          </div>
          <Badge className={`px-3 py-1 text-[10px] font-black tracking-tighter shadow-lg bg-gradient-to-br ${getRankColor(profile.rank)} border-none text-white italic transition-all duration-300 group-hover:scale-105`}>
            {profile.rank}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="pt-4 space-y-4">
        {/* Hardware Matrix */}
        <div className="grid grid-cols-2 gap-3">
          <div className="flex items-center gap-3 p-2 bg-black/20 rounded border border-white/5 relative overflow-hidden">
            <Monitor className="w-3.5 h-3.5 text-cyan-400 opacity-70" />
            <div className="min-w-0 flex-1">
               <div className="text-[9px] text-white/40 uppercase font-bold tracking-tighter leading-none flex items-center justify-between gap-2">
                 Graphics Unit
                 {metrics && <span className="text-cyan-400/80 font-mono text-[8px]">{metrics.gpuLoad}%</span>}
               </div>
               <div className="text-[10px] text-white font-medium truncate">{profile.info?.gpu?.model || 'Detecting...'}</div>
               <div className="text-[9px] text-cyan-300/60 font-mono">
                 {metrics ? `${metrics.vramUsedMb > 0 ? (Math.round(metrics.vramUsedMb / 1024 * 10) / 10) : '0.0'} / ${profile.info?.gpu?.vramGb} GB` : `${profile.info?.gpu?.vramGb}GB VRAM`}
               </div>
            </div>
          </div>
          <div className="flex items-center gap-3 p-2 bg-black/20 rounded border border-white/5">
            <Cpu className="w-3.5 h-3.5 text-amber-500 opacity-70" />
            <div className="min-w-0 flex-1">
               <div className="text-[9px] text-white/40 uppercase font-bold tracking-tighter leading-none flex items-center justify-between">
                 Compute Node
                 {metrics && <span className="text-amber-500/80 font-mono text-[8px]">{metrics.cpuLoad}%</span>}
               </div>
               <div className="text-[10px] text-white font-medium truncate">{profile.info?.cpu?.model?.split('(')[0] || 'Detecting...'}</div>
               <div className="text-[9px] text-amber-500/60 font-mono">
                 {profile.info?.cpu?.speed || 0} GHz • {profile.info?.cpu?.threads || 0}T
               </div>
            </div>
          </div>
          <div className="flex items-center gap-3 p-2 bg-black/20 rounded border border-white/5">
            <Brain className="w-3.5 h-3.5 text-purple-400 opacity-70" />
            <div className="min-w-0 flex-1">
               <div className="text-[9px] text-white/40 uppercase font-bold tracking-tighter leading-none flex items-center justify-between">
                 Memory Bank
                 {metrics && <span className="text-purple-400/80 font-mono text-[8px]">{Math.round((metrics.memUsedGb / (metrics.memTotalGb || 1)) * 100)}%</span>}
               </div>
               <div className="text-[10px] text-white font-medium truncate">
                 {metrics && metrics.memUsedGb > 0 ? `${metrics.memUsedGb}GB USED` : `${profile.info?.ram?.totalGb ?? 0}GB RAM`}
               </div>
               <div className="text-[9px] text-purple-400/60 font-mono flex items-center gap-1">
                  <span>{metrics && metrics.memAvailableGb > 0 ? `${metrics.memAvailableGb}GB FREE` : `${profile.info?.ram?.type || 'DDR5'}`}</span>
                  <span className="opacity-30">•</span>
                  <span>{profile.info?.ram?.totalGb ?? 0}GB TOTAL</span>
               </div>
            </div>
          </div>
          <div className="flex items-center gap-3 p-2 bg-black/20 rounded border border-white/5">
            <Activity className="w-3.5 h-3.5 text-green-400 opacity-70" />
            <div className="min-w-0 flex-1">
               <div className="text-[9px] text-white/40 uppercase font-bold tracking-tighter leading-none">Sim Interface</div>
               <div className="text-[10px] text-white font-medium truncate">
                 {(profile.info?.controllers?.allDevices || [])[0]?.name || 'Standard HID'}
               </div>
               <div className="flex gap-1 mt-0.5">
                  {(profile.info?.controllers?.allDevices || []).length > 0 ? (
                    (profile.info?.controllers?.allDevices || []).map((d, i) => (
                      <div key={i} className={`w-1.5 h-1.5 rounded-full ${d.source === 'VENDOR_SDK' ? 'bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.5)]' : 'bg-green-500 opacity-50'} animate-pulse`} title={`${d.name} [${d.source}]`}></div>
                    ))
                  ) : (
                    <div className="w-1.5 h-1.5 rounded-full bg-white/10"></div>
                  )}
               </div>
            </div>
          </div>
        </div>

        {/* Dynamic Context: History & Achievements */}
        <div className="grid grid-cols-2 gap-4 border-t border-white/5 pt-4">
           {/* Rig Evolution Timeline */}
           <div className="space-y-3">
              <div className="flex items-center gap-2 px-1">
                 <Activity className="w-3 h-3 text-white/30" />
                 <span className="text-[10px] text-white/50 font-black uppercase tracking-widest">Rig Evolution</span>
              </div>
              <div className="space-y-2 max-h-[140px] overflow-y-auto pr-2 scrollbar-hide">
                 {history.map((step, i) => (
                    <div key={i} className="flex gap-3 relative pb-2 group/step">
                       {i !== history.length - 1 && <div className="absolute left-[5px] top-3 bottom-0 w-[1px] bg-white/10 group-hover/step:bg-primary/30 transition-colors"></div>}
                       <div className={`w-2.5 h-2.5 rounded-full mt-1 z-10 border border-black group-hover/step:scale-125 transition-transform bg-gradient-to-br ${getRankColor(step.rigRank)}`}></div>
                       <div className="min-w-0 flex-1">
                          <div className="text-[9px] text-white/80 font-bold leading-none">{step.changeReason || 'Upgrade'}</div>
                          <div className="text-[8px] text-white/30 uppercase mt-0.5 font-mono">
                            {new Date(step.timestamp).toLocaleDateString()} • {step.rigRank}
                          </div>
                       </div>
                    </div>
                 ))}
                 {history.length === 0 && <div className="text-[9px] text-white/20 italic">No historical records found</div>}
              </div>
           </div>

           {/* Hardware Achievements */}
           <div className="space-y-3">
              <div className="flex items-center gap-2 px-1">
                 <Zap className="w-3 h-3 text-yellow-500 opacity-70" />
                 <span className="text-[10px] text-white/50 font-black uppercase tracking-widest">Achievements</span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                 {achievements.map((ach, i) => (
                    <div key={i} className="aspect-square bg-black/40 border border-white/5 rounded-lg flex items-center justify-center group/ach relative cursor-help" title={`${ach.title}: ${ach.description}`}>
                       <AchievementIcon id={ach.id} className="w-4 h-4 text-primary group-hover/ach:scale-110 group-hover/ach:text-white transition-all" />
                       <div className="absolute inset-0 bg-primary/10 opacity-0 group-hover/ach:opacity-100 rounded-lg transition-opacity"></div>
                    </div>
                 ))}
                 {achievements.length === 0 && (
                   <div className="col-span-4 aspect-[4/1] bg-black/20 rounded border border-dashed border-white/5 flex items-center justify-center">
                     <span className="text-[8px] text-white/20 uppercase font-black uppercase tracking-tighter leading-none">Vault Zero</span>
                   </div>
                 )}
              </div>
           </div>
        </div>

        {/* Inventory & Network Overlay */}
        <div className="mt-4 pt-4 border-t border-white/5 space-y-4">
           {/* Storage Grid */}
           <div className="space-y-2">
              <div className="flex items-center gap-2 px-1">
                 <HardDrive className="w-3 h-3 text-cyan-400 opacity-70" />
                 <span className="text-[10px] text-white/50 font-black uppercase tracking-widest">Storage Inventory</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                 {(profile.info?.storageInventory || []).slice(0, 4).map((disk, i) => (
                    <div key={i} className="bg-black/30 border border-white/5 p-2 rounded flex flex-col relative group/disk">
                       {disk.isSystemDrive && <div className="absolute top-1 right-1 w-1 h-1 rounded-full bg-amber-500 shadow-[0_0_5px_rgba(245,158,11,0.5)]"></div>}
                       <div className="text-[10px] text-white/90 font-bold truncate leading-tight">{disk.name}</div>
                       <div className="text-[8px] text-white/30 uppercase font-mono mt-0.5 flex justify-between">
                         <span>{disk.sizeGb}GB</span>
                         <span className="text-white/20">{disk.type === 'SSD' ? 'NVMe/SATA' : 'HDD'}</span>
                       </div>
                    </div>
                 ))}
                 {(!profile.info?.storageInventory || profile.info.storageInventory.length === 0) && (
                    <div className="col-span-2 text-[10px] text-white/20 italic p-2 bg-black/20 rounded">No auxiliary drives identified</div>
                 )}
              </div>
           </div>

           {/* Network Status */}
           <div className="flex items-center justify-between p-2 bg-white/2 border border-white/5 rounded">
              <div className="flex items-center gap-2">
                 <Wifi className="w-3.5 h-3.5 text-primary" />
                 <div className="flex flex-col">
                    <span className="text-[9px] text-white/30 uppercase font-black leading-none tracking-tighter">Primary Telemetry</span>
                    <span className={`text-[10px] font-mono mt-1 ${getLatencyQuality(profile.info?.network?.latencyMs).color}`}>
                      {profile.info?.network?.latencyMs || '--'}ms PING
                    </span>
                 </div>
              </div>
              <div className="h-6 w-[1px] bg-white/5"></div>
              <div className="flex flex-col items-end">
                 <span className="text-[9px] text-white/30 uppercase font-bold leading-none tracking-tighter">Vortex-Link</span>
                 <span className={`text-[9px] font-black uppercase mt-1 ${getLatencyQuality(profile.info?.network?.latencyMs).color}`}>
                   {getLatencyQuality(profile.info?.network?.latencyMs).text}
                 </span>
              </div>
           </div>
        </div>

        {/* Intelligence Link */}
        <div className="mt-4 pt-3 border-t border-white/5">
           <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                 <ShieldCheck className="w-3 h-3 text-primary" />
                 <span className="text-[10px] text-white/70 font-bold uppercase tracking-widest">Active Intelligence</span>
              </div>
              <div className="flex-1 h-[1px] bg-white/10"></div>
              <span className="text-[10px] font-mono text-primary truncate max-w-[120px]">
                {activeModel ? activeModel.split('/').pop() : 'NO_MODEL_LOADED'}
              </span>
           </div>
        </div>

        {/* Live SDK Telemetry Feed */}
        {metrics?.moza && (
          <div className="mt-4 pt-3 border-t border-primary/20 bg-primary/2 p-2 rounded relative overflow-hidden group/sdk">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping"></div>
                <span className="text-[9px] font-black text-cyan-400 uppercase tracking-widest">Live SDK Telemetry</span>
              </div>
              <Badge variant="outline" className="text-[8px] h-3.5 border-cyan-400/30 text-cyan-400/60 bg-cyan-400/5">
                {Math.round(metrics.moza.steering)}°
              </Badge>
            </div>
            
            <div className="space-y-1.5">
              {/* Steering Axis */}
              <div className="space-y-0.5">
                 <div className="flex justify-between text-[7px] text-white/30 uppercase font-bold">
                   <span>Steering</span>
                   <span>{Math.round(metrics.moza.steering)}°</span>
                 </div>
                 <div className="h-1 bg-white/5 rounded-full overflow-hidden relative">
                    <div 
                      className="absolute top-0 bottom-0 bg-cyan-500 transition-all duration-75"
                      style={{ 
                        left: '50%', 
                        width: `${Math.abs(metrics.moza.steering / 9)}%`,
                        transform: metrics.moza.steering < 0 ? 'translateX(-100%)' : 'none'
                      }}
                    ></div>
                 </div>
              </div>
              
              {/* Pedals */}
              <div className="grid grid-cols-2 gap-2">
                 <div className="space-y-0.5">
                    <div className="flex justify-between text-[7px] text-white/30 uppercase font-bold">
                       <span>Throttle</span>
                       <span>{Math.round(metrics.moza.throttle * 100)}%</span>
                    </div>
                    <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                       <div className="h-full bg-green-500 transition-all duration-75" style={{ width: `${metrics.moza.throttle * 100}%` }}></div>
                    </div>
                 </div>
                 <div className="space-y-0.5">
                    <div className="flex justify-between text-[7px] text-white/30 uppercase font-bold">
                       <span>Brake</span>
                       <span>{Math.round(metrics.moza.brake * 100)}%</span>
                    </div>
                    <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                       <div className="h-full bg-red-500 transition-all duration-75" style={{ width: `${metrics.moza.brake * 100}%` }}></div>
                    </div>
                 </div>
              </div>
            </div>
            <div className="absolute top-0 right-0 p-1 opacity-10">
              <Activity className="w-8 h-8 text-cyan-400" />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
