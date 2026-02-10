import React, { useState, useEffect } from 'react';
import { 
  Activity, 
  ShieldCheck, 
  ShieldAlert, 
  ShieldQuestion, 
  RefreshCw, 
  Search, 
  CheckCircle2, 
  AlertCircle, 
  Zap, 
  MonitorPlay,
  ArrowRightLeft,
  Globe
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { Button } from "@core/components/ui/button";
import { Progress } from "@core/components/ui/progress";
import { getSyncStatus } from '@/lib/GlobalSyncService';

export default function TelemetryHealthPanel() {
  const [auditData, setAuditData] = useState(null);
  const [syncData, setSyncData] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const runAudit = async () => {
    if (!window.electronAPI?.diagnostics) return;
    setIsRefreshing(true);
    try {
      const results = await window.electronAPI.diagnostics.runAudit();
      const sync = getSyncStatus();
      setAuditData(results);
      setSyncData(sync);
    } catch (error) {
      console.error('Audit failed:', error);
    } finally {
      setTimeout(() => setIsRefreshing(false), 500);
    }
  };

  useEffect(() => {
    runAudit();
    const interval = setInterval(runAudit, 5000); // Auto-audit every 5s
    return () => clearInterval(interval);
  }, []);

  const getStatusIcon = (status) => {
    switch (status) {
      case 'Pass': return <CheckCircle2 className="w-4 h-4 text-emerald-500" />;
      case 'Warning': return <AlertCircle className="w-4 h-4 text-amber-500" />;
      case 'Fail': return <ShieldAlert className="w-4 h-4 text-rose-500" />;
      default: return <ShieldQuestion className="w-4 h-4 text-white/60" />;
    }
  };

  const getComplianceBadge = (status) => {
    switch (status) {
      case 'Sovereign':
        return (
          <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30 flex items-center gap-1.5 px-3 py-1">
            <ShieldCheck className="w-4 h-4" />
            Sovereign Compliant
          </Badge>
        );
      case 'Degraded':
        return (
          <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30 flex items-center gap-1.5 px-3 py-1">
            <ShieldQuestion className="w-4 h-4" />
            Compliance Degraded
          </Badge>
        );
      case 'Insecure':
        return (
          <Badge className="bg-rose-500/20 text-rose-400 border-rose-500/30 flex items-center gap-1.5 px-3 py-1">
            <ShieldAlert className="w-4 h-4" />
            Vulnerable
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="flex items-center gap-1.5 px-3 py-1">
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            Auditing Environment...
          </Badge>
        );
    }
  };

  return (
    <Card className="bg-white/5/50 border-white/10 backdrop-blur-xl">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-500/10 rounded-lg">
              <ArrowRightLeft className="w-5 h-5 text-indigo-400" />
            </div>
            <div>
              <CardTitle className="text-white text-lg">Telemetry Bridge Status</CardTitle>
              <p className="text-white/60 text-xs">SimHub Relay & Discovery Compliance</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            {auditData && getComplianceBadge(auditData.complianceStatus)}
            <Button 
              size="sm" 
              variant="ghost" 
              className="text-white/70 hover:text-white h-8"
              onClick={runAudit}
              disabled={isRefreshing}
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {auditData ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              {auditData.checks.map((check) => (
                <div key={check.id} className="flex items-start gap-3 p-3 bg-black/40 rounded-xl border border-white/10/50 group hover:border-white/15/50 transition-colors">
                  <div className="mt-0.5">{getStatusIcon(check.status)}</div>
                  <div className="space-y-1">
                    <p className="text-white text-sm font-medium">{check.name}</p>
                    <p className="text-white/60 text-[11px] leading-relaxed">{check.message}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-4 p-4 bg-black/60 rounded-xl border border-indigo-500/10 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-white/70 text-xs flex items-center gap-2">
                    <Zap className="w-3.5 h-3.5 text-amber-500" />
                    Firehose Activity
                  </span>
                  <span className="text-white text-xs font-mono">{auditData.checks.find(c => c.id === 'telemetry_flow')?.message.split('(')[1]?.split(')')[0] || 'Idle'}</span>
                </div>
                <Progress 
                  value={auditData.complianceStatus === 'Sovereign' ? 100 : auditData.complianceStatus === 'Degraded' ? 60 : 20} 
                  className={`h-1.5 ${auditData.complianceStatus === 'Sovereign' ? 'bg-emerald-500/20' : 'bg-rose-500/20'}`}
                />
              </div>

              <div className="space-y-3">
                <div className="p-3 bg-indigo-500/5 rounded-lg border border-indigo-500/10">
                  <div className="flex items-center gap-2 mb-1">
                    <MonitorPlay className="w-3.5 h-3.5 text-indigo-400" />
                    <span className="text-white/90 text-[11px] font-medium">Active Signature</span>
                  </div>
                  <p className="text-white text-sm font-semibold">
                    {auditData.checks.find(c => c.id === 'signature_lock')?.message.includes('Locked to') 
                      ? auditData.checks.find(c => c.id === 'signature_lock')?.message.split('Locked to ')[1].split(' signature')[0] 
                      : 'None Detected'}
                  </p>
                </div>
                
                <p className="text-[10px] text-white/60 leading-tight italic">
                  * All telemetry is anchored via the SimHub Relay Manifest v{auditData.manifestVersion}. 
                  Zero-trust verification active.
                </p>
              </div>

              {syncData && (
                <div className="pt-2 border-t border-white/10/50 mt-2">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-white/60 flex items-center gap-1.5 uppercase tracking-wider font-bold">
                      <Globe className="w-3 h-3 text-indigo-400" />
                      Collective Sync
                    </span>
                    <span className={syncData.status === 'Synchronized' ? 'text-emerald-400' : 'text-white/70'}>
                      {syncData.status}
                    </span>
                  </div>
                  {syncData.lastSync && (
                    <p className="text-[9px] text-white/40 mt-0.5">
                      Last Beacon: {new Date(syncData.lastSync).toLocaleTimeString()} ({syncData.totalSummariesRelayed} relayed)
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="h-40 flex flex-col items-center justify-center gap-3 py-8">
            <Search className="w-8 h-8 text-white/30 animate-pulse" />
            <p className="text-white/60 text-sm">Initializing Compliance Audit...</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
