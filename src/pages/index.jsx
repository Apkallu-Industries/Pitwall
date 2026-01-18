import Layout from "./Layout.jsx";

import SteamAuth from "./SteamAuth";

import TelemetryOverlayWindow from "./TelemetryOverlayWindow";
import TelemetryTest from "./TelemetryTest";

import Dashboard from "./Dashboard";
import RemoteDash from "./RemoteDash";
import SetupAdviceWindow from "./SetupAdviceWindow";

import Library from "./Library";
import Achievements from "./Achievements";
import Activate from "./Activate";
import TelemetryPopout from "./TelemetryPopout";
import SessionHistory from "./SessionHistory";
import Leaderboards from "./Leaderboards";
import Launcher from "./Launcher";
import RennsportDashboard from "./Dashboard"; // Reusing Dashboard for now or placeholder
import { SovereignWorkspaceLoader } from '@/components/SovereignWorkspaceLoader';
import { useParams } from 'react-router-dom';


import { HashRouter as Router, Route, Routes, useLocation, Navigate } from 'react-router-dom';
import { useEffect, useState } from "react";

const PAGES = {
    
    SteamAuth: SteamAuth,
    
    TelemetryOverlayWindow: TelemetryOverlayWindow,
    TelemetryTest: TelemetryTest,
    
    Dashboard: Dashboard,
    RemoteDash: RemoteDash,
    SetupAdviceWindow: SetupAdviceWindow,
    Library: Library,
    Achievements: Achievements,
    Activate: Activate,
    TelemetryPopout: TelemetryPopout,
    SessionHistory: SessionHistory,
    Leaderboards: Leaderboards,
    Launcher: Launcher,
    RennsportDashboard: RennsportDashboard,
}

function _getCurrentPage(url) {
    if (url.endsWith('/')) {
        url = url.slice(0, -1);
    }
    let urlLastPart = url.split('/').pop();
    if (urlLastPart.includes('?')) {
        urlLastPart = urlLastPart.split('?')[0];
    }

    const pageName = Object.keys(PAGES).find(page => page.toLowerCase() === urlLastPart.toLowerCase());
    return pageName || Object.keys(PAGES)[0];
}

function SovereignShellWrapper({ gameId: propGameId }) {
    const { gameId: paramGameId } = useParams();
    const gameId = propGameId || paramGameId || 'iracing';
    return <SovereignWorkspaceLoader gameId={gameId} />;
}

// Create a wrapper component that uses useLocation inside the Router context
function PagesContent() {
    const location = useLocation();
    const currentPage = _getCurrentPage(location.pathname);
    const [isActivated, setIsActivated] = useState(null);

    useEffect(() => {
        const checkLicense = async () => {
            try {
                const res = await window.electron.invoke('license:verify');
                setIsActivated(res.valid);
            } catch (err) {
                console.error('License check failed:', err);
                setIsActivated(false);
            }
        };
        checkLicense();
    }, [location.pathname]);

    console.log(`[Index] Render. Path: ${location.pathname}, Search: ${location.search}, hash: ${location.hash}, isActivated: ${isActivated}`);

    // Show visible loading state
    if (isActivated === null && location.pathname !== '/Activate') {
        return (
             <div className="min-h-screen bg-slate-950 flex items-center justify-center text-white">
                 <div className="text-center">
                     <div className="animate-spin text-4xl mb-4">⚙️</div>
                     <p>Verifying License...</p>
                 </div>
             </div>
        );
    }

    // Redirect to Activation if not valid
    if (isActivated === false && location.pathname !== '/Activate') {
        console.log('[Index] Redirecting to /Activate');
        return <Navigate to="/Activate" replace />;
    }

    if (location.pathname === '/telemetry-popout') {
        return (
            <Routes>
                <Route path="/telemetry-popout" element={<TelemetryPopout />} />
            </Routes>
        );
    }

    return (
        <Layout currentPageName={currentPage}>
            <Routes>            
                <Route path="/" element={<Launcher />} />
                <Route path="/Activate" element={<Activate />} />
                <Route path="/SteamAuth" element={<SteamAuth />} />
                <Route path="/Launcher" element={<Launcher />} />
                <Route path="/TelemetryOverlayWindow" element={<TelemetryOverlayWindow />} />
                <Route path="/TelemetryTest" element={<TelemetryTest />} />
                <Route path="/Dashboard" element={<Dashboard />} />
                <Route path="/RemoteDash/:dashId" element={<RemoteDash />} />
                <Route path="/SetupAdviceWindow" element={<SetupAdviceWindow />} />
                <Route path="/Library" element={<Library />} />
                <Route path="/achievements" element={<Achievements />} />
                <Route path="/telemetry-popout" element={<TelemetryPopout />} />
                <Route path="/SessionHistory" element={<SessionHistory />} />
                <Route path="/Leaderboards" element={<Leaderboards />} />
                <Route path="/RennsportDashboard" element={<Dashboard />} />
                <Route path="/Sovereign/:gameId" element={<SovereignShellWrapper />} />
                <Route path="/iRacingApp" element={<SovereignShellWrapper gameId="iracing" />} />
                <Route path="/PMRApp" element={<SovereignShellWrapper gameId="pmr" />} />
                <Route path="/ACEVOApp" element={<SovereignShellWrapper gameId="acevo" />} />

            </Routes>
        </Layout>
    );
}

export default function Pages() {
    return (
        <Router>
            <PagesContent />
        </Router>
    );
}