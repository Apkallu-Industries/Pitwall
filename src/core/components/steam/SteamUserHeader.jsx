// src/components/steam/SteamUserHeader.jsx
import React, { useEffect, useState } from 'react';
import { Avatar, AvatarImage, AvatarFallback } from '@core/components/ui/avatar';
import { apiClient } from '@/api/apiClient';
import { Loader2 } from 'lucide-react';

export default function SteamUserHeader() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchProfile() {
      console.log('[SteamUserHeader] Fetching profile...');
      let profileLoaded = false;
      
      try {
        const data = await apiClient.auth.me();
        console.log('[SteamUserHeader] Backend response:', data);
        if (data && data.steam_id) {
          // Check if we're trying to overwrite a real profile with a placeholder
          const isPlaceholder = data.display_name === 'Authenticated User';
          const hasRealProfile = profile && profile.personaname && profile.personaname !== 'Authenticated User';
          
          if (isPlaceholder && hasRealProfile) {
            console.log('[SteamUserHeader] Backend returned placeholder while we have a real profile. Skipping update.');
            return;
          }

          // Harmonize backend fields with component state
          const normalizedProfile = {
            ...data,
            personaname: data.display_name,
            avatarfull: data.avatar_url,
          };
          
          setProfile(normalizedProfile);
          console.log('[SteamUserHeader] Profile set from backend:', normalizedProfile);
          
          // Persist for next session
          localStorage.setItem('steam_profile', JSON.stringify(normalizedProfile));
          profileLoaded = true;
          
          // Inform Electron main process about the current user
          if (window.electronAPI?.steam?.setUser) {
            window.electronAPI.steam.setUser(normalizedProfile);
          }
        }
      } catch (e) {
        console.error('[SteamUserHeader] Failed to load profile from backend:', e);
      }
      
      // If backend didn't provide profile, try localStorage
      if (!profileLoaded) {
        try {
          const storedProfile = localStorage.getItem('steam_profile');
          console.log('[SteamUserHeader] localStorage steam_profile:', storedProfile);
          if (storedProfile) {
            const profileData = JSON.parse(storedProfile);
            console.log('[SteamUserHeader] Using stored profile data:', profileData);
            setProfile(profileData);
          } else {
            console.log('[SteamUserHeader] No profile in localStorage');
          }
        } catch (storageErr) {
          console.error('[SteamUserHeader] Failed to load from localStorage:', storageErr);
        }
      }
      
      setLoading(false);
    }
    
    fetchProfile();
    
    // Listen for storage changes (when profile is stored after auth)
    const handleStorageChange = (e) => {
      if (e.key === 'steam_profile' && e.newValue) {
        console.log('[SteamUserHeader] Storage changed, reloading profile');
        try {
          const profileData = JSON.parse(e.newValue);
          setProfile(profileData);
        } catch (err) {
          console.error('[SteamUserHeader] Failed to parse storage change:', err);
        }
      }
    };
    
    window.addEventListener('storage', handleStorageChange);
    
    // Listen for background profile refresh from main process
    const handleProfileRefreshed = (event, data) => {
      console.log('[SteamUserHeader] Profile info refreshed from main process:', data);
      if (data) {
        const normalizedProfile = {
          ...data,
          steam_id: data.steamid,
          personaname: data.personaname,
          avatarfull: data.avatarfull,
        };
        setProfile(normalizedProfile);
        localStorage.setItem('steam_profile', JSON.stringify(normalizedProfile));
      }
    };

    if (window.electron) {
      window.electron.on('steam:profile-refreshed', handleProfileRefreshed);
    }
    
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      if (window.electron) {
        window.electron.removeListener('steam:profile-refreshed', handleProfileRefreshed);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // profile intentionally excluded to prevent infinite loop

  if (loading) {
    return (
      <div className="flex items-center space-x-2 p-2">
        <Loader2 className="w-5 h-5 animate-spin text-white/80" />
        <span className="text-sm text-white/80">Loading Steam profile…</span>
      </div>
    );
  }

  if (!profile) {
    return null; // No Steam linked – nothing to show
  }

  const handleOpenProfile = (e) => {
    e.preventDefault();
    if (window.electronAPI?.shell?.openExternal) {
      window.electronAPI.shell.openExternal(profile.profileurl);
    } else {
      window.open(profile.profileurl, '_blank');
    }
  };

  return (
    <div className="flex items-center space-x-3 p-3 bg-[#171a21] border-b border-white/10 shadow-lg relative overflow-hidden">
      {/* Official Steam blue accent bar */}
      <div className="absolute left-0 top-0 bottom-0 w-1 bg-[#66c0f4]"></div>
      
      <div className="pl-2 flex items-center space-x-4">
        <div className="relative">
          <Avatar className="w-12 h-12 border border-[#66c0f4]/50 rounded-none">
            <AvatarImage src={profile.avatarfull} alt={profile.personaname} className="rounded-none px-[1px] py-[1px] bg-white/10" />
            <AvatarFallback className="rounded-none">{profile.personaname?.[0]}</AvatarFallback>
          </Avatar>
        </div>

        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            <span className="text-lg font-bold text-[#66c0f4] uppercase tracking-tight leading-none">
              {profile.personaname}
            </span>
          </div>
          <button
            onClick={handleOpenProfile}
            className="text-[10px] text-white/60 hover:text-white uppercase tracking-widest mt-1 transition-colors text-left font-semibold"
          >
            View Official Steam Profile
          </button>
        </div>
      </div>
      
      <div className="ml-auto flex items-center gap-4 pr-4">
        <div className="hidden md:flex flex-col items-end">
          <span className="text-[9px] text-[#66c0f4]/60 uppercase tracking-[0.2em] font-black">
            Status: Authenticated
          </span>
          <span className="text-[9px] text-white/40 uppercase tracking-widest">
            Steam Core Integration v1.0
          </span>
        </div>
      </div>
    </div>
  );
}
