import React, { lazy, Suspense, useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Activity } from 'lucide-react';
import SovereignCinematic from './SovereignCinematic';

/**
 * Game ID to Folder Name Mapping
 * Maps the internal game ID to the actual folder name in the codebase
 */
const GAME_FOLDER_MAP = {
  iracing: 'iRacing',
  pmr: 'PMR',
  acc: 'ACC',
  acevo: 'ACE',
  lmu: 'LMU',
  rennsport: 'Rennsport'
};

/**
 * SovereignWorkspaceLoader
 * Dynamically loads the correct {FOLDER}_Template/SovereignShell for each sim
 */
export function SovereignWorkspaceLoader({ gameId: propGameId }) {
  const { gameId: paramGameId } = useParams();
  const gameId = propGameId || paramGameId || 'iracing';

  // Map game ID to folder name
  const folderName = GAME_FOLDER_MAP[gameId] || 'iRacing';

  const [isBooting, setIsBooting] = useState(true);
  const [handshake, setHandshake] = useState(null);
  const [isReady, setIsReady] = useState(false);

  // Dynamically import the workspace based on folder
  const SovereignShellComponent = React.useMemo(() => {
    try {
      return lazy(() => import(`@/sims/${folderName}/SovereignShell.jsx`)
        .then(module => ({ default: module.SovereignShell }))
        .catch(err => {
          console.error(`[WorkspaceLoader] Failed to load ${folderName} from src/sims:`, err);
          throw err; // Let lazy handle it or catch below
        })
      );
    } catch (err) {
      console.error('[WorkspaceLoader] Critical error:', err);
      return () => (
        <div className="min-h-screen bg-black flex items-center justify-center text-white">
          <div className="text-center">
            <Activity className="w-12 h-12 text-red-500 mx-auto mb-4 animate-pulse" />
            <h2 className="text-xl font-bold mb-2">Workspace Load Failed</h2>
            <p className="text-white/60">Could not load {folderName} workspace</p>
          </div>
        </div>
      );
    }
  }, [folderName]);

  // 📡 Switchboard Handshake Logic
  // We wait for the backend to signal { ready: true } via handshake:update
  useEffect(() => {
    let unsubHandshake, unsubUpdate, unsubPulse;

    if (window.electronAPI?.on) {
      console.log(`[WorkspaceLoader] Awaiting Switchboard readiness for ${gameId}...`);

      // 0. Immediate Status Check (Avoid missing handshake during mount)
      if (window.electronAPI.launcher?.getSimStatus) {
        window.electronAPI.launcher.getSimStatus().then(statusMap => {
          const simStatus = statusMap?.[gameId];
          if (simStatus?.running || simStatus?.handshake?.ready) {
            console.log(`[WorkspaceLoader] Sim ${gameId} already active. Releasing shell.`);
            setIsReady(true);
          }
        });
      }

      // 1. Initial Handshake
      unsubHandshake = window.electronAPI.on('handshake:received', (data) => {
        if (data.game === gameId) {
          console.log(`[Switchboard] Handshake received for ${gameId}`, data.handshake);
          setHandshake(data.handshake);
          if (data.handshake.ready) setIsReady(true);
        }
      });

      // 2. Readiness Update
      unsubUpdate = window.electronAPI.on('handshake:update', (data) => {
        if (data.game === gameId && data.ready) {
          console.log(`[Switchboard] Readiness signal received for ${gameId}`);
          setIsReady(true);
        }
      });

      // 3. Fallback: Pulse detected (Legacy support)
      unsubPulse = window.electronAPI.on('telemetry:update', (data) => {
        if (data && !isReady) {
          console.log(`[WorkspaceLoader] Pulse detected for ${gameId}. Bridge established.`);
          setIsReady(true);
          setIsBooting(false); // fail-safe: drop cinematic if telemetry already flowing
        }
      });
    }

    // Safety timeout: release after 8 seconds no matter what
    const safetyTimer = setTimeout(() => {
      if (!isReady) {
        console.warn(`[WorkspaceLoader] Readiness timeout for ${gameId}. Forcing release.`);
        setIsReady(true);
        setIsBooting(false);
      }
    }, 8000);

    return () => {
      if (unsubHandshake) unsubHandshake();
      if (unsubUpdate) unsubUpdate();
      if (unsubPulse) unsubPulse();
      clearTimeout(safetyTimer);
    };
  }, [gameId, isReady]);

  return (
    <div className="relative min-h-screen bg-black overflow-hidden">
      {isBooting && (
        <SovereignCinematic
          gameId={gameId}
          onComplete={() => {
            // Only allow completion if we have at least started the handshake
            if (isReady) {
              setIsBooting(false);
            } else {
              // Wait a tiny bit more for pulse
              setTimeout(() => setIsBooting(false), 2000);
            }
          }}
        />
      )}

      <div className={`${isBooting ? 'opacity-0 scale-95 pointer-events-none' : 'opacity-100 scale-100'} transition-all duration-1000 ease-out`}>
        <Suspense fallback={null}>
          {!isBooting && <SovereignShellComponent gameId={gameId} />}
        </Suspense>
      </div>
    </div>
  );
}
