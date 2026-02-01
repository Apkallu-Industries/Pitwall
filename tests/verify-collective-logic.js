
// Mock Dependencies
const RATING_LEVELS = [
    { name: 'Rookie', min: 0 },
    { name: 'Bronze', min: 240 },
    { name: 'Silver', min: 360 },
    { name: 'Gold', min: 450 },
    { name: 'Platinum', min: 540 },
    { name: 'Cathedral', min: 588 },
];

const COLLECTIVE_LEVELS = [
    { name: 'Novice', min: 0 },
    { name: 'Adept', min: 600 },
    { name: 'Polymath', min: 1500 },
    { name: 'Sovereign', min: 2500 },
];

function getCollectiveLevel(score) {
    return [...COLLECTIVE_LEVELS].reverse().find(l => score >= l.min) || COLLECTIVE_LEVELS[0];
}

// Mock of the existing calculateDriverScore (simplified to match the utility)
function calculateDriverScore(sessions) {
    // Simplified: Average of metrics * 5 * 1.2
    let totalMetrics = 0;
    let count = 0;

    sessions.forEach(s => {
        // Assume simplified flat structure for test
        totalMetrics += s.score; // 0-100
        count++;
    });

    const avg = count > 0 ? totalMetrics / count : 0;
    // 5 axes * avg * 1.2 = roughly avg * 6
    return { overall: Math.round(avg * 6), dna: {} };
}

// COPIED LOGIC TO VERIFY
function calculateCollectiveScore(sessions) {
    if (!sessions || sessions.length === 0) return { totalScore: 0, gameScores: {}, level: COLLECTIVE_LEVELS[0] };

    // Group sessions by game
    const games = {};
    sessions.forEach(s => {
        const game = (s.game || 'unknown').toLowerCase();
        if (!games[game]) games[game] = [];
        games[game].push(s);
    });

    let totalScore = 0;
    const gameScores = {};

    Object.entries(games).forEach(([game, gameSessions]) => {
        const { overall } = calculateDriverScore(gameSessions);
        gameScores[game] = overall;
        totalScore += overall;
    });

    // Polymath Bonus: +50 points for each game with at least one session
    const uniqueGames = Object.keys(games).length;
    if (uniqueGames > 1) {
        totalScore += (uniqueGames * 50);
    }

    return {
        totalScore,
        gameScores,
        level: getCollectiveLevel(totalScore)
    };
}

// TEST CASES
const sessions = [
    { game: 'acevo', score: 80 }, // ~480
    { game: 'acevo', score: 90 }, // ~540 (avg is 85 -> 510)
    { game: 'iracing', score: 70 }, // ~420
];

const result = calculateCollectiveScore(sessions);

console.log('--- Verification Results ---');
console.log('ACEvo Score (Expected ~510):', result.gameScores['acevo']);
console.log('iRacing Score (Expected ~420):', result.gameScores['iracing']);
console.log('Sim Bonus (Expected 100):', Object.keys(result.gameScores).length * 50);
console.log('Total Score (Expected 510 + 420 + 100 = 1030):', result.totalScore);
console.log('Collective Level (Expected Adept):', result.level.name);

if (result.totalScore === 1030 && result.level.name === 'Adept') {
    console.log('✅ TEST PASSED');
    process.exit(0);
} else {
    console.log('❌ TEST FAILED');
    process.exit(1);
}
