
import { useLocation } from 'react-router-dom';
import gamesData from '../../config/games.json';
import SteamUserHeader from '@core/components/steam/SteamUserHeader';
import ddreLogo from '@/assets/game-icons/DDRE.ico';

export default function Layout({ children, currentPageName }) {
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const activeGameId = searchParams.get('game');
  const activeGame = gamesData.find(g => g.id === activeGameId);

  return (
    <div className="min-h-screen bg-black flex flex-col">
      <SteamUserHeader />
      
      {/* Active Game Pinning Bar */}
      {activeGame && (
        <div className="bg-white/5 border-b border-white/10 px-6 py-2 flex items-center justify-between animate-in slide-in-from-top duration-500">
          <div className="flex items-center gap-3">
            <div className="p-1 bg-black border border-white/10 rounded">
              <img src={activeGame.logo} alt={activeGame.name} className="h-5 w-auto object-contain" />
            </div>
            <span className="text-[10px] font-black text-white/50 tracking-widest uppercase">
              Sovereign Instance: <span className="text-white">{activeGame.name}</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
             <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_#10b981]"></div>
             <span className="text-[9px] font-bold text-emerald-500 uppercase tracking-tighter">Live Link Established</span>
          </div>
        </div>
      )}

      <main className="w-full flex-grow">
        {children}
      </main>

      <footer className="border-t border-white/10 bg-white/5/50 backdrop-blur mt-12 w-full">
        <div className="w-full px-6 py-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="text-center md:text-left">
              <p className="text-white/80 text-sm">
                © 2025 Data Driven Race Engineer (DDRE)
              </p>
              <p className="text-white/40 text-xs mt-1">
                Licensed to Black-Net Systems
              </p>
            </div>
            <div className="flex items-center gap-6 text-sm">
              <a 
                href="http://blacknet.systems" 
                target="_blank" 
                rel="noopener noreferrer" 
                className="text-cyan-400 hover:text-cyan-300 transition-colors"
              >
                blacknet.systems
              </a>
              <a 
                href="mailto:devs@blacknet.systems"
                className="text-white/60 hover:text-white/80 transition-colors"
              >
                devs@blacknet.systems
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
