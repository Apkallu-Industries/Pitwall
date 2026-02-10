import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Button } from "@core/components/ui/button";
import { Badge } from "@core/components/ui/badge";
import { Settings, CheckCircle2, XCircle, RotateCcw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

export default function SteamSettings() {
  const navigate = useNavigate();
  const [isSteamSkipped, setIsSteamSkipped] = React.useState(
    localStorage.getItem('skip_steam_auth') === 'true'
  );
  const [hasSteamToken, setHasSteamToken] = React.useState(
    !!localStorage.getItem('auth_token')
  );

  const handleResetSteamPreference = () => {
    localStorage.removeItem('skip_steam_auth');
    setIsSteamSkipped(false);
    toast.success('Steam preference reset. You can now sign in from the auth page.');
  };

  const handleSignOut = () => {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('skip_steam_auth');
    setHasSteamToken(false);
    setIsSteamSkipped(false);
    toast.success('Signed out of Steam');
    navigate('/SteamAuth');
  };

  const handleGoToSteamAuth = () => {
    localStorage.removeItem('skip_steam_auth');
    navigate('/SteamAuth');
  };

  return (
    <Card className="bg-white/5/50 border-white/10">
      <CardHeader>
        <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
          <Settings className="w-5 h-5" />
          Steam Integration Settings
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Current Status */}
        <div className="bg-white/10 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm text-white/80">Steam Authentication</span>
            {hasSteamToken ? (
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

          <div className="flex items-center justify-between">
            <span className="text-sm text-white/80">Steam Features</span>
            {isSteamSkipped ? (
              <Badge variant="outline" className="bg-amber-500/20 text-amber-400 border-amber-500/30">
                Skipped
              </Badge>
            ) : (
              <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/30">
                Enabled
              </Badge>
            )}
          </div>
        </div>

        {/* Information */}
        <div className="space-y-2">
          <p className="text-sm text-white/80">
            Steam integration provides additional features:
          </p>
          <ul className="text-xs text-white/60 space-y-1 list-disc list-inside">
            <li>Track Steam achievements</li>
            <li>Steam overlay for friends chat</li>
            <li>Profile stats and game library sync</li>
            <li>Automatic game detection</li>
          </ul>
        </div>

        {/* Actions */}
        <div className="space-y-2 pt-2 border-t border-white/10">
          {hasSteamToken ? (
            <Button
              onClick={handleSignOut}
              variant="outline"
              className="w-full border-white/15 hover:bg-white/10"
            >
              <XCircle className="w-4 h-4 mr-2" />
              Sign Out of Steam
            </Button>
          ) : isSteamSkipped ? (
            <>
              <Button
                onClick={handleGoToSteamAuth}
                className="w-full bg-gradient-to-r from-[#171a21] to-[#1b2838] hover:from-[#1b2838] hover:to-[#171a21]"
              >
                Connect Steam Account
              </Button>
              <Button
                onClick={handleResetSteamPreference}
                variant="outline"
                className="w-full border-white/15 hover:bg-white/10"
              >
                <RotateCcw className="w-4 h-4 mr-2" />
                Reset Steam Preference
              </Button>
            </>
          ) : (
            <Button
              onClick={handleGoToSteamAuth}
              className="w-full bg-gradient-to-r from-[#171a21] to-[#1b2838] hover:from-[#1b2838] hover:to-[#171a21]"
            >
              Connect Steam Account
            </Button>
          )}
        </div>

        {/* Desktop Mode Notice */}
        {typeof window !== 'undefined' && window.electronAPI && (
          <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-3 mt-4">
            <p className="text-blue-400 text-xs">
              <strong>Desktop Mode:</strong> Steam features are optional. The app uses native telemetry adapters for all core functionality.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
