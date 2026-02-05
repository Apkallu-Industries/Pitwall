import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Loader2, History, AlertCircle, RefreshCw } from 'lucide-react';
import { apiClient } from '@/api/apiClient';
import SessionCard from './SessionCard';
import { Button } from "@core/components/ui/button";

export default function SessionHistory() {
  const [sessions, setSessions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [user, setUser] = useState(null);

  const fetchHistory = async () => {
    setIsLoading(true);
    setError(null);
    try {
      // 1. Get current driver/user
      const currentUser = await apiClient.auth.me();
      setUser(currentUser);
      
      const driverId = currentUser?.steam_id || localStorage.getItem('userId') || 'anonymous';
      
      // 2. Fetch cards from API
      // Note: We use the fetchApi helper pattern if we don't have a direct entity method yet
      const baseUrl = (typeof window !== 'undefined' && (window.location.protocol === 'file:' || window.electronAPI)) 
        ? 'http://127.0.0.1:3001/api' 
        : '/api';
        
      const response = await fetch(`${baseUrl}/session-cards/driver/${driverId}`);
      if (!response.ok) throw new Error('Failed to fetch session history');
      
      const data = await response.json();
      setSessions(data.sessions || data.cards || []);
    } catch (err) {
      console.error('[SessionHistory] Error:', err);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  if (isLoading && sessions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <Loader2 className="w-10 h-10 text-game-color animate-spin" />
        <p className="text-white/70 font-medium">Loading session history...</p>
      </div>
    );
  }

  if (error) {
    return (
      <Card className="bg-rose-500/5 border-rose-500/20">
        <CardContent className="py-10 flex flex-col items-center text-center gap-4">
          <AlertCircle className="w-12 h-12 text-rose-500 opacity-50" />
          <div>
            <h3 className="text-white font-bold text-lg">Failed to Load History</h3>
            <p className="text-white/70 max-w-md mx-auto mt-2">{error}</p>
          </div>
          <Button 
            onClick={fetchHistory}
            variant="outline"
            className="border-rose-500/50 text-rose-400 hover:bg-rose-500/10"
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Retry Connection
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-game-color/10 rounded-lg">
            <History className="w-6 h-6 text-game-color" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-white">Cathedral Session Log</h2>
            <p className="text-white/70 text-sm">Chronological record of your sovereign performance</p>
          </div>
        </div>
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={fetchHistory}
          className="text-white/60 hover:text-white"
        >
          <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {sessions.length === 0 ? (
        <Card className="bg-white/5/50 border-white/10 border-dashed">
          <CardContent className="py-20 text-center">
            <History className="w-16 h-16 text-white/20 mx-auto mb-4" />
            <h3 className="text-white/60 font-medium text-lg">No Sessions Recorded Yet</h3>
            <p className="text-white/40 max-w-xs mx-auto mt-2">
              Complete a lap in any supported simulator to begin building your Cathedral history.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {sessions.map((session) => (
            <SessionCard key={session.id} session={session} />
          ))}
        </div>
      )}
    </div>
  );
}
