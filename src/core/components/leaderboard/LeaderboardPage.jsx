import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@core/components/ui/select";
import { Trophy, Filter, Car, MapPin, Gamepad2, Loader2, ChevronDown } from 'lucide-react';
import Leaderboard from './Leaderboard';
import { apiClient } from '@/api/apiClient';
import iracingTracks from '@/utils/iracing_tracks_catalog.json';

const GAMES = [
    { id: 'iracing', name: 'iRacing' },
    { id: 'pmr', name: 'Project Motor Racing' },
    { id: 'acc', name: 'Assetto Corsa Competizione' },
    { id: 'lmu', name: 'Le Mans Ultimate' },
    { id: 'acevo', name: 'Assetto Corsa EVO' },
    { id: 'rennsport', name: 'RENNSPORT' }
];

export default function LeaderboardPage() {
    const [selectedGame, setSelectedGame] = useState('iracing');
    const [selectedTrack, setSelectedTrack] = useState('Spa-Francorchamps');
    const [selectedCar, setSelectedCar] = useState('Porsche 992 GT3 R');
    const [entries, setEntries] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [currentUser, setCurrentUser] = useState(null);

    useEffect(() => {
        apiClient.auth.me().then(setUser => setCurrentUser(setUser));
    }, []);

    const fetchLeaderboard = async () => {
        setIsLoading(true);
        try {
            const baseUrl = (typeof window !== 'undefined' && (window.location.protocol === 'file:' || window.electronAPI)) 
                ? 'http://127.0.0.1:3001/api' 
                : '/api';
            
            const response = await fetch(`${baseUrl}/leaderboards/${selectedGame}/${encodeURIComponent(selectedTrack)}/${encodeURIComponent(selectedCar)}`);
            if (response.ok) {
                const data = await response.json();
                setEntries(data.leaderboard || []);
            }
        } catch (err) {
            console.error('Failed to fetch leaderboard:', err);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchLeaderboard();
    }, [selectedGame, selectedTrack, selectedCar]);

    const driverId = currentUser?.steam_id || localStorage.getItem('userId') || 'anonymous';

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-3">
                <div className="p-2 bg-amber-500/10 rounded-lg">
                    <Trophy className="w-6 h-6 text-amber-500" />
                </div>
                <div>
                    <h2 className="text-2xl font-bold text-white">Sovereign Leaderboards</h2>
                    <p className="text-white/70 text-sm">Global rankings across the six sovereign simulators</p>
                </div>
            </div>

            {/* Selection Filters */}
            <Card className="bg-white/5/50 border-white/10 backdrop-blur">
                <CardContent className="p-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-white/60 uppercase flex items-center gap-2">
                                <Gamepad2 className="w-3 h-3" /> Simulator
                            </label>
                            <Select value={selectedGame} onValueChange={setSelectedGame}>
                                <SelectTrigger className="bg-black border-white/10 text-white">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-white/5 border-white/10">
                                    {GAMES.map(g => (
                                        <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-bold text-white/60 uppercase flex items-center gap-2">
                                <MapPin className="w-3 h-3" /> Track
                            </label>
                            <Select value={selectedTrack} onValueChange={setSelectedTrack}>
                                <SelectTrigger className="bg-black border-white/10 text-white">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-white/5 border-white/10 max-h-[400px]">
                                    {selectedGame === 'iracing' ? (
                                        iracingTracks.map(t => (
                                            <SelectItem key={t.url} value={t.name}>{t.name}</SelectItem>
                                        ))
                                    ) : (
                                        <>
                                            <SelectItem value="Spa-Francorchamps">Spa-Francorchamps</SelectItem>
                                            <SelectItem value="Nürburgring Nordschleife">Nürburgring Nordschleife</SelectItem>
                                            <SelectItem value="Monza">Monza</SelectItem>
                                        </>
                                    )}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-bold text-white/60 uppercase flex items-center gap-2">
                                <Car className="w-3 h-3" /> Vehicle
                            </label>
                            <Select value={selectedCar} onValueChange={setSelectedCar}>
                                <SelectTrigger className="bg-black border-white/10 text-white">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-white/5 border-white/10">
                                    <SelectItem value="Porsche 992 GT3 R">Porsche 992 GT3 R</SelectItem>
                                    <SelectItem value="Ferrari 296 GT3">Ferrari 296 GT3</SelectItem>
                                    <SelectItem value="BMW M4 GT3">BMW M4 GT3</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Leaderboard Rendering */}
            <div className="flex justify-center">
                {isLoading ? (
                    <div className="py-20 flex flex-col items-center gap-4">
                        <Loader2 className="w-10 h-10 text-amber-500 animate-spin" />
                        <p className="text-white/60 font-medium">Consulting Cathedral Records...</p>
                    </div>
                ) : (
                    <Leaderboard 
                        entries={entries} 
                        source={selectedGame}
                        track={selectedTrack}
                        car={selectedCar}
                        currentUserDriverId={driverId}
                        title={`${selectedTrack} Rankings`}
                    />
                )}
            </div>
        </div>
    );
}
