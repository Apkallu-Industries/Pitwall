import React from 'react';
import { getGameIcon, getScoreColor } from '../../utils/sessionCardUtils';

/**
 * Leaderboard - A clean, high-performance ranking component
 */
const Leaderboard = ({ entries, title, source, track, car, currentUserDriverId }) => {
    const gameIcon = getGameIcon(source);

    return (
        <div style={{
            background: 'rgba(255, 255, 255, 0.03)',
            borderRadius: '16px',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            overflow: 'hidden',
            width: '100%',
            maxWidth: '800px'
        }}>
            {/* Header */}
            <div style={{ 
                padding: '20px', 
                background: 'rgba(255, 255, 255, 0.05)', 
                display: 'flex', 
                alignItems: 'center', 
                gap: '16px',
                borderBottom: '1px solid rgba(255, 255, 255, 0.1)'
            }}>
                {gameIcon && <img src={gameIcon} alt={source} style={{ width: '24px', height: '24px' }} />}
                <div>
                    <h2 style={{ margin: 0, fontSize: '20px', fontWeight: '700' }}>{title || 'Leaderboard'}</h2>
                    <div style={{ fontSize: '12px', opacity: 0.6 }}>{track} • {car}</div>
                </div>
            </div>

            {/* Table */}
            <div style={{ padding: '0' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
                    <thead style={{ background: 'rgba(0,0,0,0.2)', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', fontSize: '11px', letterSpacing: '1px' }}>
                        <tr>
                            <th style={{ padding: '12px 20px', textAlign: 'left', width: '60px' }}>POS</th>
                            <th style={{ padding: '12px 20px', textAlign: 'left' }}>DRIVER</th>
                            <th style={{ padding: '12px 20px', textAlign: 'right' }}>BEST LAP</th>
                            <th style={{ padding: '12px 20px', textAlign: 'center' }}>LAPS</th>
                            <th style={{ padding: '12px 20px', textAlign: 'center' }}>AVG SCORE</th>
                        </tr>
                    </thead>
                    <tbody>
                        {entries.map((entry, idx) => {
                            const isCurrentUser = entry.driverId === currentUserDriverId;
                            const scoreColor = getScoreColor(entry.avgScore);

                            return (
                                <tr 
                                    key={entry.driverId}
                                    style={{ 
                                        borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
                                        background: isCurrentUser ? 'rgba(255, 255, 255, 0.08)' : 'transparent',
                                        transition: 'background 0.2s'
                                    }}
                                    onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)'}
                                    onMouseLeave={(e) => e.currentTarget.style.background = isCurrentUser ? 'rgba(255, 255, 255, 0.08)' : 'transparent'}
                                >
                                    <td style={{ padding: '16px 20px', fontWeight: '700', color: entry.position <= 3 ? '#fbbf24' : '#fff' }}>
                                        #{entry.position}
                                    </td>
                                    <td style={{ padding: '16px 20px' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <span style={{ fontWeight: '600' }}>{entry.driverName}</span>
                                            {isCurrentUser && (
                                                <span style={{ fontSize: '9px', background: '#3b82f6', padding: '2px 6px', borderRadius: '4px', textTransform: 'uppercase' }}>YOU</span>
                                            )}
                                        </div>
                                    </td>
                                    <td style={{ padding: '16px 20px', textAlign: 'right', fontFamily: 'monospace', fontWeight: '700', color: scoreColor }}>
                                        {entry.bestLapFormatted}
                                    </td>
                                    <td style={{ padding: '16px 20px', textAlign: 'center', opacity: 0.6 }}>
                                        {entry.totalLaps}
                                    </td>
                                    <td style={{ padding: '16px 20px', textAlign: 'center' }}>
                                        <span style={{ 
                                            padding: '4px 8px', 
                                            borderRadius: '6px', 
                                            background: `${scoreColor}22`, 
                                            color: scoreColor,
                                            fontWeight: '700',
                                            fontSize: '12px'
                                        }}>
                                            {entry.avgScore}
                                        </span>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
                {entries.length === 0 && (
                    <div style={{ padding: '40px', textAlign: 'center', opacity: 0.4 }}>
                        No data available for this leaderboard.
                    </div>
                )}
            </div>
        </div>
    );
};

export default Leaderboard;
