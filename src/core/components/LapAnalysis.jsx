import React, { useState, useEffect } from 'react';
import { electronAPI } from '@shared/utils/electron-api-wrapper';

function LapAnalysis() {
  const [sessions, setSessions] = useState([]);
  const [selectedSession, setSelectedSession] = useState('');
  const [laps, setLaps] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadSessions();
  }, []);

  useEffect(() => {
    if (selectedSession) {
      loadLaps();
    }
  }, [selectedSession]);

  const loadSessions = async () => {
    try {
      const result = await electronAPI.listSessions({});
      if (result.success) {
        setSessions(result.data);
      }
    } catch (error) {
      console.error('Error loading sessions:', error);
    }
  };

  const loadLaps = async () => {
    setLoading(true);
    try {
      const result = await electronAPI.listLaps({ sessionId: selectedSession });
      if (result.success) {
        setLaps(result.data);
      }
    } catch (error) {
      console.error('Error loading laps:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (ms) => {
    if (!ms) return 'N/A';
    const minutes = Math.floor(ms / 60000);
    const seconds = ((ms % 60000) / 1000).toFixed(3);
    return `${minutes}:${seconds.padStart(6, '0')}`;
  };

  const getBestLap = () => {
    if (laps.length === 0) return null;
    return laps.reduce((best, lap) => {
      if (!lap.isValid) return best;
      if (!best || lap.lapTimeMs < best.lapTimeMs) return lap;
      return best;
    }, null);
  };

  const bestLap = getBestLap();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold mb-2">Lap Analysis</h2>
        <p className="text-muted-foreground">
          Analyze your lap times and performance
        </p>
      </div>

      {/* Session Selector */}
      <div className="bg-card border border-border rounded-lg p-4">
        <label className="block text-sm font-medium mb-2">Select Session</label>
        <select
          className="w-full px-3 py-2 bg-background border border-input rounded-md"
          value={selectedSession}
          onChange={(e) => setSelectedSession(e.target.value)}
        >
          <option value="">Choose a session...</option>
          {sessions.map((session) => (
            <option key={session.sessionId} value={session.sessionId}>
              {session.trackName} - {session.game} - {new Date(session.startTime).toLocaleDateString()}
            </option>
          ))}
        </select>
      </div>

      {/* Analysis Content */}
      {!selectedSession ? (
        <div className="bg-card border border-border rounded-lg p-12 text-center">
          <p className="text-muted-foreground">Select a session to view lap analysis</p>
        </div>
      ) : loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="text-muted-foreground">Loading laps...</div>
        </div>
      ) : laps.length === 0 ? (
        <div className="bg-card border border-border rounded-lg p-12 text-center">
          <p className="text-muted-foreground">No laps found for this session</p>
        </div>
      ) : (
        <>
          {/* Best Lap Card */}
          {bestLap && (
            <div className="bg-card border border-border rounded-lg p-6">
              <h3 className="text-lg font-semibold mb-4">Best Lap</h3>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <div className="text-sm text-muted-foreground">Lap Time</div>
                  <div className="text-2xl font-bold font-mono">
                    {formatTime(bestLap.lapTimeMs)}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">Sector 1</div>
                  <div className="text-xl font-mono">
                    {formatTime(bestLap.sector1Ms)}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">Sector 2</div>
                  <div className="text-xl font-mono">
                    {formatTime(bestLap.sector2Ms)}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">Sector 3</div>
                  <div className="text-xl font-mono">
                    {formatTime(bestLap.sector3Ms)}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Laps Table */}
          <div className="bg-card border border-border rounded-lg overflow-hidden">
            <table className="w-full">
              <thead className="bg-muted">
                <tr>
                  <th className="px-6 py-3 text-left text-sm font-semibold">Lap</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold">Time</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold">Sector 1</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold">Sector 2</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold">Sector 3</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold">Valid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {laps.map((lap) => (
                  <tr
                    key={lap.lapId}
                    className={`hover:bg-accent transition-colors ${
                      lap.lapId === bestLap?.lapId ? 'bg-primary/5' : ''
                    }`}
                  >
                    <td className="px-6 py-4 font-medium">{lap.lapNumber}</td>
                    <td className="px-6 py-4 font-mono">
                      {formatTime(lap.lapTimeMs)}
                    </td>
                    <td className="px-6 py-4 font-mono text-sm">
                      {formatTime(lap.sector1Ms)}
                    </td>
                    <td className="px-6 py-4 font-mono text-sm">
                      {formatTime(lap.sector2Ms)}
                    </td>
                    <td className="px-6 py-4 font-mono text-sm">
                      {formatTime(lap.sector3Ms)}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`px-2 py-1 text-xs rounded-full ${
                          lap.isValid
                            ? 'bg-green-500/20 text-green-500'
                            : 'bg-red-500/20 text-red-500'
                        }`}
                      >
                        {lap.isValid ? 'Valid' : 'Invalid'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

export default LapAnalysis;
