import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Button } from "@core/components/ui/button";
import { Badge } from "@core/components/ui/badge";
import { Input } from "@core/components/ui/input";
import { Settings, CheckCircle2, XCircle, User, LogOut, FolderOpen } from 'lucide-react';
import { toast } from 'sonner';

export default function IRacingSettings() {
  const [profile, setProfile] = React.useState(null);
  const [isLoading, setIsLoading] = React.useState(false);
  const [clientId, setClientId] = React.useState('');
  const [isSaving, setIsSaving] = React.useState(false);
  const [stats, setStats] = React.useState(null);
  const [summary, setSummary] = React.useState(null);
  const [lapFilesPath, setLapFilesPath] = React.useState('');

  // Check if already logged in
  React.useEffect(() => {
    checkProfile();
    fetchConfig();
    fetchLapFilesPath();
  }, []);

  const checkProfile = async () => {
    if (window.electronAPI?.iracing) {
      const result = await window.electronAPI.iracing.getProfile();
      if (result.success && result.user) {
        setProfile(result.user);
        fetchExtendedData();
      }
    }
  };

  const fetchExtendedData = async () => {
    if (window.electronAPI?.iracing) {
      const statsRes = await window.electronAPI.iracing.getCareerStats();
      if (statsRes.success) setStats(statsRes.data);

      const summaryRes = await window.electronAPI.iracing.getMemberSummary();
      if (summaryRes.success) setSummary(summaryRes.data);
    }
  };

  const fetchConfig = async () => {
    if (window.electronAPI?.iracing) {
      const result = await window.electronAPI.iracing.getConfig();
      if (result.success && result.config.clientId) {
        setClientId(result.config.clientId);
      }
    }
  };

  const fetchLapFilesPath = async () => {
    if (window.electronAPI?.iracing) {
      const result = await window.electronAPI.iracing.getConfig();
      if (result.success && result.config.lapFilesPath) {
        setLapFilesPath(result.config.lapFilesPath);
      } else {
        // Auto-detect default path
        const userProfile = process.env.USERPROFILE || process.env.HOME;
        const defaultPath = `${userProfile}\\OneDrive\\Documents\\iRacing\\lapfiles`;
        setLapFilesPath(defaultPath);
      }
    }
  };

  const handleBrowseLapFiles = async () => {
    if (window.electronAPI?.dialog) {
      const result = await window.electronAPI.dialog.openDirectory({
        title: 'Select iRacing Lap Files Folder',
        defaultPath: lapFilesPath
      });
      
      if (result.success && result.path) {
        setLapFilesPath(result.path);
        await handleSaveLapFilesPath(result.path);
      }
    }
  };

  const handleSaveLapFilesPath = async (path) => {
    try {
      await window.electronAPI.iracing.configure({ lapFilesPath: path || lapFilesPath });
      toast.success('Lap files path saved');
    } catch (err) {
      toast.error('Failed to save path: ' + err.message);
    }
  };

  const handleSaveConfig = async () => {
    setIsSaving(true);
    try {
      await window.electronAPI.iracing.configure({ clientId });
      toast.success('iRacing configuration saved');
    } catch (err) {
      toast.error('Failed to save config: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogin = async () => {
    setIsLoading(true);
    try {
      // Try OAuth first, fall back to legacy if no client ID
      const result = await window.electronAPI.iracing.loginOAuth();

      if (result.success) {
        setProfile(result.user);
        toast.success(`Welcome, ${result.user.displayName}!`);
      } else if (result.error?.includes('client ID')) {
        toast.error('iRacing OAuth not configured. Contact developer to register app.');
      } else {
        toast.error(result.error || 'Login failed');
      }
    } catch (err) {
      toast.error('Login error: ' + err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    await window.electronAPI?.iracing?.logout();
    setProfile(null);
    toast.success('Logged out of iRacing');
  };

  const getLicenseColor = (licenseClass) => {
    const colors = {
      'A': 'text-blue-400 border-blue-500/30 bg-blue-500/20',
      'B': 'text-green-400 border-green-500/30 bg-green-500/20',
      'C': 'text-yellow-400 border-yellow-500/30 bg-yellow-500/20',
      'D': 'text-orange-400 border-orange-500/30 bg-orange-500/20',
      'R': 'text-red-400 border-red-500/30 bg-red-500/20'
    };
    return colors[licenseClass] || colors['R'];
  };

  const getCoachingMode = (iRating) => {
    if (iRating < 1500) return { mode: 'full', label: 'Full Coaching', color: 'text-green-400' };
    if (iRating < 3000) return { mode: 'targeted', label: 'Targeted Coaching', color: 'text-yellow-400' };
    return { mode: 'minimal', label: 'Engineer Mode', color: 'text-blue-400' };
  };

  return (
    <Card className="bg-white/5/50 border-white/10">
      <CardHeader>
        <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
          <Settings className="w-5 h-5 text-orange-400" />
          iRacing Integration
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Status */}
        <div className="bg-white/10 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm text-white/80">iRacing Account</span>
            {profile ? (
              <Badge className="bg-green-500/20 text-green-400 border-green-500/30">
                <CheckCircle2 className="w-3 h-3 mr-1" />
                Connected
              </Badge>
            ) : (
              <Badge variant="outline" className="bg-white/30/50 text-white/80 border-white/20">
                <XCircle className="w-3 h-3 mr-1" />
                Not Connected
              </Badge>
            )}
          </div>

          {profile && (
            <>
              <div className="flex items-center gap-3 pt-2 border-t border-white/15">
                <div className="w-10 h-10 rounded-full bg-orange-500/20 flex items-center justify-center">
                  <User className="w-5 h-5 text-orange-400" />
                </div>
                <div>
                  <div className="text-white font-medium">{profile.displayName}</div>
                  <div className="text-white/50 text-xs">ID: {profile.custId}</div>
                </div>
              </div>

              {/* Licenses */}
              <div className="grid grid-cols-2 gap-2">
                {profile.licenses?.slice(0, 4).map((license, idx) => (
                  <div key={idx} className="bg-white/5/50 rounded p-2">
                    <div className="text-xs text-white/60">{license.category}</div>
                    <div className="flex items-center gap-1 mt-1">
                      <Badge className={`text-xs ${getLicenseColor(license.licenseClass)}`}>
                        {license.licenseClass} {license.safetyRating}
                      </Badge>
                      <span className="text-white text-xs font-medium">{license.iRating}</span>
                    </div>
                  </div>
                ))}
              </div>

              {(() => {
                const coaching = getCoachingMode(profile.primaryIRating);
                return (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-white/60">Coaching Mode</span>
                    <span className={coaching.color}>{coaching.label}</span>
                  </div>
                );
              })()}

              {/* Career Stats */}
              {stats && (
                <div className="pt-3 border-t border-white/10 space-y-2">
                  <div className="text-[10px] uppercase text-white/40 font-bold tracking-wider">Career Statistics</div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-black/20 rounded p-2 text-center">
                      <div className="text-white font-bold">{stats[0]?.starts || 0}</div>
                      <div className="text-[9px] text-white/30 uppercase">Starts</div>
                    </div>
                    <div className="bg-black/20 rounded p-2 text-center border-l border-white/5">
                      <div className="text-green-400 font-bold">{stats[0]?.wins || 0}</div>
                      <div className="text-[9px] text-white/30 uppercase">Wins</div>
                    </div>
                    <div className="bg-black/20 rounded p-2 text-center border-l border-white/5">
                      <div className="text-amber-400 font-bold">{(stats[0]?.top5 || 0)}</div>
                      <div className="text-[9px] text-white/30 uppercase">Top 5s</div>
                    </div>
                  </div>
                </div>
              )}

              {/* Recent Summary */}
              {summary && (
                <div className="pt-3 border-t border-white/10 space-y-2">
                  <div className="text-[10px] uppercase text-white/40 font-bold tracking-wider">Recent Activity (L12M)</div>
                  <div className="flex items-center justify-between text-xs px-1">
                    <span className="text-white/40 italic">Avg Finish:</span>
                    <span className="text-white font-mono font-bold">P{Math.round(summary.avg_finish || 0)}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs px-1">
                    <span className="text-white/40 italic">Laps Led:</span>
                    <span className="text-white font-mono">{summary.laps_led || 0}</span>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Configuration */}
        {!profile && (
          <div className="space-y-4 mb-4">
            {/* Standard Login (Default) */}
            <div className="bg-white/5 p-4 rounded border border-white/15">
              <p className="text-sm text-white/90 leading-relaxed mb-4">
                <span className="text-white font-bold">Standard Mode (Recommended)</span><br />
                Click <strong>Connect</strong> below to log in via the official iRacing window. No configuration required.
              </p>

              <div className="pt-2 border-t border-white/10">
                <button
                  onClick={() => setClientId(clientId ? '' : 'ADVANCED_MODE')}
                  className="text-xs text-white/60 hover:text-white/70 underline decoration-dotted"
                >
                  {clientId === 'ADVANCED_MODE' ? 'Hide Advanced Settings' : 'Advanced: Configure OAuth Client ID'}
                </button>
              </div>
            </div>

            {/* Advanced Configuration */}
            {clientId === 'ADVANCED_MODE' || (clientId && clientId !== 'ADVANCED_MODE') ? (
              <div className="p-4 bg-black rounded-lg border border-white/10 shadow-inner">
                <div className="space-y-2">
                  <label className="text-xs uppercase text-white/60 font-bold tracking-wider">Advanced: OAuth Client ID</label>
                  <div className="flex gap-2">
                    <Input
                      value={clientId === 'ADVANCED_MODE' ? '' : clientId}
                      onChange={(e) => setClientId(e.target.value)}
                      placeholder="Optional Client ID"
                      className="!bg-white/5 !border-white/15 !text-white !h-9 !text-sm"
                    />
                    <Button
                      onClick={handleSaveConfig}
                      disabled={isSaving}
                      className="!h-9 !bg-white/10 !text-white hover:!bg-white/30 border border-white/15"
                    >
                      SAVE
                    </Button>
                  </div>
                  <p className="text-xs text-white/60 mt-1">
                    *Leave blank to use Standard Mode. Only required if you have a registered app.
                  </p>
                  {clientId && clientId !== 'ADVANCED_MODE' && (
                    <div className="mt-2 p-2 bg-black/50 rounded border border-white/10">
                      <code className="text-xs text-green-500 font-mono block break-all">
                        http://localhost:9998/auth/iracing/callback
                      </code>
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        )}

        {/* Lap Files Path Configuration */}
        <div className="p-4 bg-white/5 rounded-lg border border-white/10">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-white/90">OLAP/BLAP Files Location</label>
              <Badge variant="outline" className="text-[10px] bg-blue-500/10 text-blue-400 border-blue-500/30">
                Corner Detection
              </Badge>
            </div>
            
            <p className="text-xs text-white/60 leading-relaxed">
              Point to your iRacing lap files folder to enable corner detection analysis. 
              Typically: <code className="text-[10px] bg-black/30 px-1 py-0.5 rounded">Documents\iRacing\lapfiles</code>
            </p>

            <div className="flex gap-2">
              <Input
                value={lapFilesPath}
                onChange={(e) => setLapFilesPath(e.target.value)}
                onBlur={() => handleSaveLapFilesPath()}
                placeholder="C:\Users\...\Documents\iRacing\lapfiles"
                className="!bg-white/5 !border-white/15 !text-white !text-xs font-mono flex-1"
              />
              <Button
                onClick={handleBrowseLapFiles}
                variant="outline"
                size="sm"
                className="!h-9 !bg-white/5 !border-white/15 hover:!bg-white/10"
                title="Browse for folder"
              >
                <FolderOpen className="w-4 h-4" />
              </Button>
            </div>

            {lapFilesPath && (
              <div className="flex items-center gap-1 text-[10px]">
                <CheckCircle2 className="w-3 h-3 text-green-400" />
                <span className="text-white/60">Path configured — corner detection enabled</span>
              </div>
            )}
          </div>
        </div>

        {/* Instructions */}


        {/* Action Button */}
        {profile ? (
          <Button
            onClick={handleLogout}
            variant="outline"
            className="w-full border-white/15 hover:bg-white/10"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Sign Out
          </Button>
        ) : (
          <Button
            onClick={handleLogin}
            disabled={isLoading}
            className="w-full bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-500 hover:to-red-500"
          >
            {isLoading ? 'Connecting...' : 'Connect iRacing Account'}
          </Button>
        )}

        {/* Features */}
        <div className="pt-2 border-t border-white/10">
          <ul className="text-xs text-white/60 space-y-1 list-disc list-inside">
            <li>iRating-based adaptive coaching</li>
            <li>License-aware setup recommendations</li>
            <li>Skill-appropriate driving advice</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
