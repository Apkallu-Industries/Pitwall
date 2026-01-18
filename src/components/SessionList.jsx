import React, { useState, useEffect } from 'react';
import { electronAPI } from '@shared/utils/electron-api-wrapper';

function SessionList() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    game: '',
    trackName: '',
  });

  useEffect(() => {
    loadSessions();
  }, [filters]);

  const loadSessions = async () => {
    setLoading(true);
    try {
      const result = await electronAPI.listSessions(filters);
      if (result.success) {
        setSessions(result.data);
      }
    } catch (error) {
      console.error('Error loading sessions:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatTime = (ms) => {
    if (!ms) return 'N/A';
    const minutes = Math.floor(ms / 60000);
    const seconds = ((ms % 60000) / 1000).toFixed(3);
    return `${minutes}:${seconds.padStart(6, '0')}`;
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold mb-2">Sessions</h2>
        <p className="text-muted-foreground">
          View and manage your racing sessions
        </p>
      </div>

      {/* Filters */}
      <div className="bg-card border border-border rounded-lg p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium mb-2">Game</label>
            <select
              className="w-full px-3 py-2 bg-background border border-input rounded-md"
              value={filters.game}
              onChange={(e) => setFilters({ ...filters, game: e.target.value })}
            >
              <option value="">All Games</option>
              <option value="ACC">Assetto Corsa Competizione</option>
              <option value="LMU">Le Mans Ultimate</option>
              <option value="PMR">Project Motor Racing</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Track</label>
            <input
              type="text"
              className="w-full px-3 py-2 bg-background border border-input rounded-md"
              placeholder="Filter by track name..."
              value={filters.trackName}
              onChange={(e) => setFilters({ ...filters, trackName: e.target.value })}
            />
          </div>
          <div className="flex items-end">
            <button
              onClick={() => setFilters({ game: '', trackName: '' })}
              className="w-full px-4 py-2 bg-secondary text-secondary-foreground rounded-md hover:bg-accent transition-colors"
            >
              Clear Filters
            </button>
          </div>
        </div>
      </div>

      {/* Sessions Table */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="text-muted-foreground">Loading sessions...</div>
        </div>
      ) : sessions.length === 0 ? (
        <div className="bg-card border border-border rounded-lg p-12 text-center">
          <p className="text-muted-foreground text-lg">No sessions found</p>
          <p className="text-sm text-muted-foreground mt-2">
            Try adjusting your filters or start a new racing session
          </p>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-lg overflow-hidden">
          <table className="w-full">
            <thead className="bg-muted">
              <tr>
                <th className="px-6 py-3 text-left text-sm font-semibold">Track</th>
                <th className="px-6 py-3 text-left text-sm font-semibold">Game</th>
                <th className="px-6 py-3 text-left text-sm font-semibold">Car</th>
                <th className="px-6 py-3 text-left text-sm font-semibold">Type</th>
                <th className="px-6 py-3 text-left text-sm font-semibold">Laps</th>
                <th className="px-6 py-3 text-left text-sm font-semibold">Best Lap</th>
                <th className="px-6 py-3 text-left text-sm font-semibold">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sessions.map((session) => (
                <tr
                  key={session.sessionId}
                  className="hover:bg-accent transition-colors cursor-pointer"
                >
                  <td className="px-6 py-4 font-medium">{session.trackName}</td>
                  <td className="px-6 py-4 text-sm">{session.game}</td>
                  <td className="px-6 py-4 text-sm">{session.carModel}</td>
                  <td className="px-6 py-4 text-sm">{session.sessionType}</td>
                  <td className="px-6 py-4 text-sm">{session.totalLaps}</td>
                  <td className="px-6 py-4 text-sm font-mono">
                    {formatTime(session.bestLapTime)}
                  </td>
                  <td className="px-6 py-4 text-sm text-muted-foreground">
                    {formatDate(session.startTime)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default SessionList;
