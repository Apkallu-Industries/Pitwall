import React, { useState, useEffect } from 'react';
import { electronAPI } from '@shared/utils/electron-api-wrapper';
import TelemetryAutoConfig from './TelemetryAutoConfig';

function Dashboard() {
  const [sessions, setSessions] = useState([]);
  const [stats, setStats] = useState({
    totalSessions: 0,
    totalLaps: 0,
    recentActivity: null,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      // Get recent sessions
      const sessionsResult = await electronAPI.listSessions({});
      if (sessionsResult.success) {
        const recentSessions = sessionsResult.data.slice(0, 5);
        setSessions(recentSessions);
        setStats(prev => ({
          ...prev,
          totalSessions: sessionsResult.data.length,
          recentActivity: recentSessions[0]?.startTime || null,
        }));
      }

      // Get total laps count
      const lapsResult = await electronAPI.dbQuery('laps', {});
      if (lapsResult.success) {
        setStats(prev => ({
          ...prev,
          totalLaps: lapsResult.data.length,
        }));
      }
    } catch (error) {
      console.error('Error loading dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (date) => {
    if (!date) return 'N/A';
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-muted-foreground">Loading dashboard...</div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-3xl font-bold mb-2">Dashboard</h2>
        <p className="text-muted-foreground">
          Welcome to DDRE Desktop - Your Data Driven Race Engineer
        </p>
      </div>

      <TelemetryAutoConfig />

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-card border border-border rounded-lg p-6">
          <div className="text-sm text-muted-foreground mb-2">Total Sessions</div>
          <div className="text-3xl font-bold">{stats.totalSessions}</div>
        </div>
        <div className="bg-card border border-border rounded-lg p-6">
          <div className="text-sm text-muted-foreground mb-2">Total Laps</div>
          <div className="text-3xl font-bold">{stats.totalLaps}</div>
        </div>
        <div className="bg-card border border-border rounded-lg p-6">
          <div className="text-sm text-muted-foreground mb-2">Recent Activity</div>
          <div className="text-lg font-semibold">
            {stats.recentActivity ? formatDate(stats.recentActivity) : 'No activity'}
          </div>
        </div>
      </div>

      {/* Recent Sessions */}
      <div>
        <h3 className="text-xl font-semibold mb-4">Recent Sessions</h3>
        {sessions.length === 0 ? (
          <div className="bg-card border border-border rounded-lg p-8 text-center">
            <p className="text-muted-foreground">No sessions yet</p>
            <p className="text-sm text-muted-foreground mt-2">
              Start racing and your sessions will appear here
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {sessions.map((session) => (
              <div
                key={session.sessionId}
                className="bg-card border border-border rounded-lg p-4 hover:bg-accent transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-semibold">{session.trackName}</div>
                    <div className="text-sm text-muted-foreground">
                      {session.game} • {session.carModel} • {session.sessionType}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-medium">
                      {session.totalLaps} laps
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {formatDate(session.startTime)}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quick Actions */}
      <div>
        <h3 className="text-xl font-semibold mb-4">Quick Actions</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button className="bg-primary text-primary-foreground px-6 py-4 rounded-lg font-semibold hover:opacity-90 transition-opacity">
            Start New Session
          </button>
          <button className="bg-secondary text-secondary-foreground px-6 py-4 rounded-lg font-semibold hover:bg-accent transition-colors">
            View All Sessions
          </button>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
