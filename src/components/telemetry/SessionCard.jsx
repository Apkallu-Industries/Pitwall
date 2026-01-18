import React from 'react';
import { 
    getGameIcon, 
    getGameDisplayName, 
    getTrackImage, 
    getCarImage, 
    getScoreColor
} from '../../utils/assetResolver';

// Helper for date formatting inside the component since we moved it from utils
const formatDate = (dateObj) => {
    if (!dateObj) return "";
    return `${dateObj.day.toString().padStart(2, '0')} ${dateObj.month} ${dateObj.year}`;
};

/**
 * SessionCard - A premium UI component for presenting session history
 * 
 * Displays: GAME-TRACK-CAR-BESTTIME-USER-DATE
 * Fetches assets dynamically from the Asset Resolver.
 */
const SessionCard = ({ sessionCard, onClick, compact = false }) => {
    if (!sessionCard) return null;

    const {
        game,
        track,
        car,
        bestLapFormatted,
        driverName,
        date,
        totalLaps,
        avgScore,
        bestScore
    } = sessionCard;

    const scoreColor = getScoreColor(avgScore);
    const gameIcon = getGameIcon(game);
    const trackImg = getTrackImage(game, track);
    const carImg = getCarImage(game, car);

    return (
        <div 
            className={`session-card ${compact ? 'compact' : ''}`}
            onClick={onClick}
            style={{
                background: 'rgba(255, 255, 255, 0.05)',
                backdropFilter: 'blur(12px)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '16px',
                padding: compact ? '16px' : '24px',
                color: '#fff',
                cursor: onClick ? 'pointer' : 'default',
                transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                position: 'relative',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
                minWidth: compact ? '280px' : '340px',
                boxShadow: '0 8px 32px rgba(0, 0, 0, 0.3)'
            }}
            onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-4px)';
                e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.3)';
                e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)';
            }}
            onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.1)';
                e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
            }}
        >
            {/* Header: Game Icon & Title */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <img 
                    src={gameIcon} 
                    alt={game} 
                    style={{ width: '24px', height: '24px', objectFit: 'contain' }}
                />
                <div style={{ flex: 1 }}>
                    <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '700', letterSpacing: '-0.5px' }}>
                        {track}
                    </h3>
                    <div style={{ fontSize: '12px', opacity: 0.6, textTransform: 'uppercase', letterSpacing: '1px' }}>
                        {getGameDisplayName(game)}
                    </div>
                </div>
            </div>

            {/* Images: Track/Car Preview (Remote) */}
            {!compact && (
                <div style={{ 
                    display: 'flex', 
                    gap: '12px', 
                    height: '100px', 
                    background: 'rgba(0,0,0,0.2)', 
                    borderRadius: '8px',
                    padding: '8px',
                    justifyContent: 'center',
                    alignItems: 'center'
                }}>
                    <div style={{ flex: 1, position: 'relative', height: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                        <img 
                            src={trackImg} 
                            alt={track} 
                            style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', opacity: 0.8, filter: 'invert(1) brightness(2)' }}
                            onError={(e) => {
                                e.target.src = 'https://raw.githubusercontent.com/SimHub/SimHub/master/Assets/Tracks/Generic/Map.png';
                            }}
                        />
                        <div style={{ position: 'absolute', bottom: 0, left: 4, fontSize: '9px', opacity: 0.4 }}>TRACK</div>
                    </div>
                    <div style={{ flex: 1, position: 'relative', height: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                        <img 
                            src={carImg} 
                            alt={car} 
                            style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                            onError={(e) => {
                                e.target.src = 'https://raw.githubusercontent.com/SimHub/SimHub/master/Assets/Cars/Generic/Side.png';
                            }}
                        />
                        <div style={{ position: 'absolute', bottom: 0, left: 4, fontSize: '9px', opacity: 0.4 }}>CAR</div>
                    </div>
                </div>
            )}

            {/* Details */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ fontSize: '14px', fontWeight: '500', color: '#ccc', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{car}</div>
                
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: '4px' }}>
                    <div>
                        <div style={{ fontSize: '11px', opacity: 0.5, textTransform: 'uppercase' }}>Best Lap</div>
                        <div style={{ fontSize: '24px', fontWeight: '800', color: scoreColor }}>{bestLapFormatted}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '13px', fontWeight: '600' }}>{driverName}</div>
                        <div style={{ fontSize: '11px', opacity: 0.5 }}>{formatDate(date)}</div>
                    </div>
                </div>
            </div>

            {/* Stats Footer */}
            <div style={{ 
                marginTop: 'auto', 
                paddingTop: '12px', 
                borderTop: '1px solid rgba(255,255,255,0.05)',
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '11px',
                opacity: 0.7
            }}>
                <span>{totalLaps} LAPS</span>
                <span>CATHERAL: {avgScore}</span>
            </div>

            {/* Score Indicator Glow */}
            <div style={{
                position: 'absolute',
                top: 0,
                right: 0,
                width: '4px',
                height: '100%',
                background: scoreColor,
                boxShadow: `0 0 10px ${scoreColor}88`
            }} />
        </div>
    );
};

export default SessionCard;
