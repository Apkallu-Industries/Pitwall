import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Button } from "@core/components/ui/button";
import { AlertCircle, ArrowRight } from 'lucide-react';
import SteamLoginButton from '@core/components/auth/SteamLoginButton';
import { apiClient } from '@/api/apiClient';

export default function SteamAuth() {
  const [error, setError] = useState(null);
  const [isElectron, setIsElectron] = useState(false);
  const [checking, setChecking] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const electronMode = typeof window !== 'undefined' && window.electronAPI;
    setIsElectron(electronMode);
    
    const checkAuthStatus = async () => {
      try {
        const data = await apiClient.auth.me();
        if (data && data.steam_id) {
          console.log('[SteamAuth] Already authenticated, redirecting...');
          navigate('/Dashboard');
          return true;
        }
        
        // Fallback to localStorage if backend check is pending/failing
        const stored = localStorage.getItem('steam_profile');
        if (stored) {
          console.log('[SteamAuth] Using stored profile for early redirect...');
          navigate('/Dashboard');
          return true;
        }
      } catch (e) {
        // Not authenticated, stay on page
      }
      return false;
    };

    const runChecks = async () => {
      const alreadyAuth = await checkAuthStatus();
      if (alreadyAuth) return;
      
      setChecking(false);

      // Check for session token in URL (Search OR Hash)
      // Try standard search first
      let token = new URLSearchParams(window.location.search).get('session_token');
      
      // Try Hash params (e.g. /#/SteamAuth?session_token=...)
      if (!token && window.location.hash.includes('?')) {
        const hashQuery = window.location.hash.split('?')[1];
        token = new URLSearchParams(hashQuery).get('session_token');
      }

      const params = new URLSearchParams(window.location.search);
      const errorParam = params.get('error');
      
      if (errorParam) {
        setError(errorParam.replace(/_/g, ' '));
      }
      
      if (token) {
        // Store token and navigate to Dashboard
        console.log('[SteamAuth] Token received, storing and navigating to Dashboard...');
        localStorage.setItem('auth_token', token);
        navigate('/Dashboard');
      }
    };

    runChecks();
  }, [navigate]);

  const handleSkipSteam = () => {
    localStorage.setItem('skip_steam_auth', 'true');
    navigate('/Dashboard');
  };

  if (checking) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="animate-spin text-4xl">⚙️</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-4">
      <Card className="w-full max-w-md bg-white/5/50 border-white/10 backdrop-blur">
        <CardHeader>
          <CardTitle className="text-2xl font-bold text-white text-center">
            Data Driven Race Engineer
          </CardTitle>
          {isElectron ? (
            <>
              <p className="text-white/80 text-sm text-center mt-2">
                Steam integration is optional in desktop mode
              </p>
              <p className="text-white/40 text-xs text-center mt-1">
                Skip to use native telemetry adapters without Steam features
              </p>
            </>
          ) : (
            <>
              <p className="text-white/80 text-sm text-center mt-2">
                Sign in with your Steam account for additional features
              </p>
              <p className="text-white/40 text-xs text-center mt-1">
                Licensed to Black-Net Systems • <a href="http://blacknet.systems" target="_blank" className="text-cyan-400 hover:underline">blacknet.systems</a>
              </p>
            </>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <div className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-lg flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-400 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-rose-400 font-medium">Authentication Error</p>
                <p className="text-rose-300 text-sm mt-1 capitalize">{error}</p>
              </div>
            </div>
          )}
          
          {isElectron ? (
            <>
              <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-4">
                <p className="text-blue-400 text-sm font-medium mb-2">Desktop Mode Active</p>
                <ul className="text-white/80 text-xs space-y-1">
                  <li>✓ Native telemetry capture (UDP/WebSocket)</li>
                  <li>✓ Optional Steam integration for Achievements</li>
                  <li>✓ Local MongoDB storage</li>
                </ul>
              </div>
              
              <SteamLoginButton returnUrl="/Dashboard" />

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-white/15"></div>
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-white/5 px-2 text-white/60">Or skip for now</span>
                </div>
              </div>
              
              <Button
                onClick={handleSkipSteam}
                variant="outline"
                className="w-full border-white/15 hover:bg-white/10"
              >
                Continue Without Steam
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
              
              <p className="text-white/60 text-xs text-center">
                Steam features: Achievements, friends overlay, profile stats
              </p>
            </>
          ) : (
            <>
              <SteamLoginButton returnUrl="/Dashboard" />
              
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-white/15"></div>
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-white/5 px-2 text-white/60">Or</span>
                </div>
              </div>
              
              <Button
                onClick={handleSkipSteam}
                variant="outline"
                className="w-full border-white/15 hover:bg-white/10"
              >
                Continue Without Steam
              </Button>
            </>
          )}
          
          <div className="text-center text-sm text-white/60 mt-4">
            <p>By continuing, you agree to our terms of service</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}