import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@core/components/ui/card";
import { Button } from "@core/components/ui/button";
import { Badge } from "@core/components/ui/badge";
import { 
  BookOpen, 
  FileText, 
  GitBranch, 
  Download, 
  ExternalLink,
  GraduationCap,
  Scroll,
  Brain,
  MessageSquare,
  LifeBuoy
} from 'lucide-react';
import { toast } from 'sonner';

// Asset references (logic handled by Electron/Browser)
const ASSETS = [
  {
    id: 'ebook',
    title: 'The Sacred Tome: Setup Guide',
    description: 'The complete comprehensive guide to race car setup physics and methodology.',
    type: 'PDF',
    size: '2.1 MB',
    icon: BookOpen,
    color: 'amber',
    path: 'assets/setup/eBook - Learn to setup your race car.pdf' 
  },
  {
    id: 'flowcharts',
    title: 'VRCE Logic Flowcharts',
    description: 'Visual decision trees for diagnosing handling issues. The core logic of the Cathedral.',
    type: 'PDF',
    size: '317 KB',
    icon: GitBranch,
    color: 'rose',
    path: 'assets/setup/VRCE_Flowcharts.pdf'
  },
  {
    id: 'setup_guide',
    title: 'Driver Setup Protocol',
    description: 'Standard operating procedures for testing and validating setup changes.',
    type: 'Markdown',
    size: '10 KB',
    icon: FileText,
    color: 'cyan',
    path: 'assets/setup/DRIVER_SETUP_GUIDE.md'
  }
];

export default function Library({ onTabChange }) {

  const handleOpenAsset = (asset) => {
    // Check for Electron API
    if (window.electronAPI && window.electronAPI.openPath) {
        // This relies on the backend resolving the relative path from the app root
        // We might need to send a specific IPC event for opening assets if openPath isn't generic
        // For now, let's simulate or try a direct fetch if web
        toast.info(`Opening ${asset.title}...`);
        window.electronAPI.openPath(asset.path); 
    } else {
        // Web fallback (won't work for local files usually, but good for structure)
        toast.error("Asset access requires Desktop App mode.");
    }
  };

  return (
    <div className="min-h-screen bg-black p-6 space-y-8">
      
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold text-white flex items-center gap-3">
            <GraduationCap className="w-8 h-8 text-amber-500" />
            Cathedral Archives
          </h1>
          <p className="text-white/80">
            The collected knowledge of the Academy. Study the texts to master the craft.
          </p>
        </div>
        <Badge variant="outline" className="border-amber-500/30 text-amber-400 bg-amber-500/10 px-4 py-1">
            Legacy Vault Unlocked
        </Badge>
      </div>

      {/* Hero Section / Featured */}
      <Card className="bg-white/5 border-amber-900/30 overflow-hidden relative group">
        <div className="absolute inset-0 bg-gradient-to-r from-amber-900/10 to-transparent pointer-events-none" />
        <CardContent className="p-8 flex flex-col md:flex-row items-center gap-8 relative z-10">
            <div className="p-6 bg-black rounded-xl border border-amber-800/50 shadow-2xl shadow-amber-900/20 transform rotate-1 group-hover:rotate-0 transition-transform duration-500">
                <Scroll className="w-16 h-16 text-amber-500" />
            </div>
            <div className="space-y-4 flex-1 text-center md:text-left">
                <h2 className="text-2xl font-semibold text-white">The Hidden Science of Race Car Setup</h2>
                <p className="text-white/80 max-w-2xl">
                    This audio-book style deep dive covers everything from tire physics to damper histograms. 
                    Essential listening for any aspiring Architect.
                </p>
                <div className="flex items-center gap-4 justify-center md:justify-start">
                    <Button 
                        className="bg-amber-600 hover:bg-amber-500 text-white"
                        onClick={() => handleOpenAsset({ path: 'assets/AudioBook/The_Hidden_Science_of_Race_Car_Setup.mp3' })}
                    >
                        <ExternalLink className="w-4 h-4 mr-2" />
                        Open Audio File
                    </Button>
                    <span className="text-xs text-white/60">MP3 • 53 MB</span>
                </div>
            </div>
        </CardContent>
      </Card>

      {/* Asset Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {ASSETS.map((asset) => (
          <Card key={asset.id} className="bg-white/5/50 border-white/10 hover:border-white/15 transition-all hover:bg-white/5 group">
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className={`p-3 rounded-lg bg-${asset.color}-500/10 text-${asset.color}-500 group-hover:bg-${asset.color}-500/20 transition-colors`}>
                  <asset.icon className="w-6 h-6" />
                </div>
                <Badge variant="secondary" className="bg-white/10 text-white/80">
                  {asset.type}
                </Badge>
              </div>
              <CardTitle className="mt-4 text-white text-lg">{asset.title}</CardTitle>
              <CardDescription className="text-white/60 line-clamp-2">
                {asset.description}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between mt-2">
                <span className="text-xs text-white/40 font-mono">{asset.size}</span>
                <Button 
                    variant="ghost" 
                    size="sm" 
                    className={`text-${asset.color}-400 hover:text-${asset.color}-300 hover:bg-${asset.color}-500/10`}
                    onClick={() => handleOpenAsset(asset)}
                >
                  <Download className="w-4 h-4 mr-2" />
                  Access
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
        
        {/* Interactive Logic Engine - NOW LIVE */}
        <Card className="bg-white/5 border-purple-900/30 relative shadow-lg shadow-purple-900/10 hover:bg-white/5/80 transition-all cursor-default">
            <CardContent className="h-full flex flex-col items-center justify-center p-8 text-center space-y-4">
                <div className="p-3 rounded-full bg-purple-500/10 text-purple-500">
                    <Brain className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-medium text-white">Interactive Logic Engine</h3>
                <p className="text-sm text-white/80">
                    The VRCE Flowcharts are now digitized and LIVE. The AI Coach uses this library to analyze your telemetry with 1:1 precision.
                </p>
                <div className="flex flex-col items-center gap-2">
                    <Badge className="bg-purple-500/20 text-purple-400 border-purple-500/30">Phase 12: LIVE</Badge>
                    <p className="text-[10px] text-white/40 uppercase tracking-widest font-bold">Integrated with AI Coach</p>
                </div>
            </CardContent>
        </Card>
      </div>

      {/* Support & Real-Time Help */}
      <div className="space-y-4">
        <h2 className="text-xl font-semibold text-white flex items-center gap-2">
          <LifeBuoy className="w-5 h-5 text-cyan-500" />
          Support & Real-Time Help
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="bg-white/5 border-white/10 hover:border-cyan-500/30 transition-all cursor-pointer group"
                onClick={() => onTabChange?.('coach')}>
            <CardContent className="p-6 flex items-center gap-4">
              <div className="p-3 rounded-lg bg-cyan-500/10 text-cyan-500 group-hover:bg-cyan-500/20">
                <MessageSquare className="w-6 h-6" />
              </div>
              <div className="flex-1">
                <h3 className="text-white font-medium">Consult Academy AI</h3>
                <p className="text-white/80 text-sm">Real-time technique coaching and setup discipline.</p>
              </div>
              <Badge className="bg-cyan-500/20 text-cyan-400 border-cyan-500/30">LOCKED TO RANK</Badge>
            </CardContent>
          </Card>

          <Card className="bg-white/5 border-white/10 hover:border-white/15 transition-all">
            <CardContent className="p-6 flex items-center gap-4">
              <div className="p-3 rounded-lg bg-white/10 text-white/80">
                <ExternalLink className="w-6 h-6" />
              </div>
              <div className="flex-1">
                <h3 className="text-white font-medium">Technical Support</h3>
                <p className="text-white/80 text-sm">Contact Black-Net Systems for license or app issues.</p>
              </div>
              <Button variant="ghost" size="sm" className="text-white/60 hover:text-white"
                      onClick={() => window.electronAPI?.shell?.openExternal('mailto:devs@blacknet.systems')}>
                Email Support
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
