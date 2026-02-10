/**
 * sessionCardUtils.js
 * 
 * Utilities for formatting and enriching Session Card data on the frontend.
 */

export const formatLapTime = (ms) => {
    if (!ms) return "--:--.---";
    const minutes = Math.floor(ms / 60000);
    const seconds = Math.floor((ms % 60000) / 1000);
    const millis = Math.floor(ms % 1000);
    return `${minutes}:${seconds.toString().padStart(2, '0')}.${millis.toString().padStart(3, '0')}`;
};

export const formatDate = (dateObj) => {
    if (!dateObj) return "";
    return `${dateObj.day.toString().padStart(2, '0')} ${dateObj.month} ${dateObj.year}`;
};

export const getGameIcon = (source) => {
    const mapping = {
        'pmr': '/assets/game-icons/PMR.ico',
        'iracing': '/assets/game-icons/iracing.ico',
        'acc': '/assets/game-icons/acc.ico',
        'lmu': '/assets/game-icons/lmu.ico',
        'ac2': '/assets/game-icons/accevo.ico',
        'accevo': '/assets/game-icons/accevo.ico',
        'rennsport': '/assets/game-icons/rennsport.ico'
    };
    return mapping[source] || '/assets/game-icons/DDRE.ico';
};

export const getGameDisplayName = (source) => {
    const mapping = {
        'pmr': 'Project Motor Racing',
        'iracing': 'iRacing',
        'acc': 'Assetto Corsa Competizione',
        'lmu': 'Le Mans Ultimate',
        'ac2': 'Assetto Corsa Evo',
        'accevo': 'Assetto Corsa Evo',
        'rennsport': 'Rennsport'
    };
    return mapping[source] || 'Unknown Sim';
};

export const getTrackImage = (source, trackName) => {
    if (!trackName) return '/assets/tracks/generic-track.png';
    const normalized = trackName.toLowerCase().replace(/[^a-z0-9]/g, '-');
    return `/assets/tracks/${source}/${normalized}.png`;
};

export const getCarImage = (source, carName) => {
    if (!carName) return '/assets/cars/generic-car.png';
    const normalized = carName.toLowerCase().replace(/[^a-z0-9]/g, '-');
    return `/assets/cars/${source}/${normalized}.png`;
};

export const getScoreColor = (score) => {
    if (score >= 90) return '#10b981'; // Green (Excellent)
    if (score >= 75) return '#fbbf24'; // Yellow (Good)
    if (score >= 50) return '#f97316'; // Orange (Average)
    return '#ef4444'; // Red (Needs work)
};
