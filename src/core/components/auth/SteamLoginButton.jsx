import React, { useState, useEffect } from 'react';
import { Button } from "@core/components/ui/button";
import { Loader2 } from 'lucide-react';

export default function SteamLoginButton({ returnUrl = '/', onSuccess }) {
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    console.log('[SteamLoginButton] Setting up event listeners');
    
    // Listen for Steam auth success from main process
    const handleSuccess = (data) => {
      console.log('[SteamLoginButton] ✅ steam:auth-success event received!', data);
      setIsLoading(false);
      
      // Safety check
      if (!data) {
        console.warn('[SteamLoginButton] Received undefined data');
        return;
      }
      
      // Store profile data if available
      if (data.profile) {
        localStorage.setItem('steam_profile', JSON.stringify(data.profile));
        console.log('[SteamLoginButton] Stored profile data:', data.profile);
      }
      
      if (onSuccess) {
        onSuccess(data.steamId);
      } else {
        // Default: navigate to Dashboard after successful auth
        console.log('[SteamLoginButton] Navigating to Dashboard...');
        window.location.href = '/#/Dashboard';
      }
    };

    const handleError = (data) => {
      console.log('[SteamLoginButton] ❌ steam:auth-error event received:', data);
      setIsLoading(false);
      console.error('[SteamLoginButton] Auth error:', data);
    };

    if (window.electronAPI?.on) {
      console.log('[SteamLoginButton] Registering IPC event listeners');
      window.electronAPI.on('steam:auth-success', handleSuccess);
      window.electronAPI.on('steam:auth-error', handleError);
    } else {
      console.error('[SteamLoginButton] electronAPI.on not available!');
    }

    return () => {
      console.log('[SteamLoginButton] Cleaning up event listeners');
      if (window.electronAPI?.off) {
        window.electronAPI.off('steam:auth-success', handleSuccess);
        window.electronAPI.off('steam:auth-error', handleError);
      }
    };
  }, [onSuccess]);

  const handleSteamLogin = async () => {
    setIsLoading(true);
    
    // Use IPC to open Steam auth popup (handles redirect properly)
    if (window.electronAPI?.steam?.authPopup) {
      try {
        const result = await window.electronAPI.steam.authPopup();
        if (!result.success) {
          console.error('[SteamLoginButton] Failed to open popup:', result.error);
          setIsLoading(false);
        }
        // Popup opened - wait for steam:auth-success event
      } catch (err) {
        console.error('[SteamLoginButton] IPC error:', err);
        setIsLoading(false);
      }
    } else {
      // Fallback for non-Electron (shouldn't happen in practice)
      console.warn('[SteamLoginButton] electronAPI.steam.authPopup not available, using fallback');
      window.location.href = 'http://127.0.0.1:3001/auth/steam';
    }
  };


  return (
    <Button
      onClick={handleSteamLogin}
      disabled={isLoading}
      className="w-full bg-gradient-to-r from-[#171a21] to-[#1b2838] hover:from-[#1b2838] hover:to-[#171a21] text-white font-semibold"
    >
      {isLoading ? (
        <>
          <Loader2 className="w-5 h-5 mr-2 animate-spin" />
          Connecting to Steam...
        </>
      ) : (
        <>
          <svg className="w-5 h-5 mr-2" viewBox="0 0 256 256" fill="currentColor">
            <path d="M127.778 0C57.325 0 0 57.325 0 127.778c0 58.766 39.792 108.295 93.867 123.076l30.717-44.531c-11.896-5.425-20.151-17.365-20.151-31.268 0-18.983 15.419-34.402 34.402-34.402 18.983 0 34.402 15.419 34.402 34.402 0 13.903-8.255 25.843-20.151 31.268l30.717 44.531C229.986 236.073 255.556 186.544 255.556 127.778 255.556 57.325 198.231 0 127.778 0z"/>
          </svg>
          Sign in through Steam
        </>
      )}
    </Button>
  );
}