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
  const templatePath = `${folderName}_Template`;

  const [isBooting, setIsBooting] = useState(true);
  const [hasPulse, setHasPulse] = useState(false);

  // Dynamically import the workspace based on folder
  const SovereignShellComponent = React.useMemo(() => {
    try {
      return lazy(() => import(`../../${folderName}/${templatePath}/SovereignShell.jsx`)
        .then(module => ({ default: module.SovereignShell }))
        .catch(err => {
          console.error(`[WorkspaceLoader] Failed to load ${folderName}/${templatePath}:`, err);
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

  // 📡 Telemetry Handshake Logic
  // We wait for the first telemetry pulse to "unseal" the cinematic
  useEffect(() => {
    let cleanup;
    if (window.electronAPI?.on) {
      console.log(`[WorkspaceLoader] Awaiting telemetry pulse for ${gameId}...`);
      cleanup = window.electronAPI.on('telemetry:update', (data) => {
        // Simple check: do we have a frame and is it for our game?
        if (data && !hasPulse) {
          console.log(`[WorkspaceLoader] Pulse detected for ${gameId}. Bridge established.`);
          setHasPulse(true);
        }
      });
    }

    // Safety timeout: release after 8 seconds no matter what
    const safetyTimer = setTimeout(() => {
      if (!hasPulse) {
        console.warn(`[WorkspaceLoader] Telemetry pulse timeout for ${gameId}. Forcing release.`);
        setHasPulse(true);
      }
    }, 8000);

    return () => {
      if (cleanup) cleanup();
      clearTimeout(safetyTimer);
    };
  }, [gameId, hasPulse]);

  return (
    <div className="relative min-h-screen bg-black overflow-hidden">
      {isBooting && (
        <SovereignCinematic
          gameId={gameId}
          onComplete={() => {
            // Only allow completion if we have at least started the handshake
            // The cinematic video ending is the animation trigger, 
            // but we might want to hold it if the pulse is late.
            // For now, if video ends AND safety timer or pulse happened, we go.
            if (hasPulse) {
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
