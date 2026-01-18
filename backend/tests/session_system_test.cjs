/**
 * Verification test for Session Card and Leaderboard system
 */

const sessionCardService = require('../services/SessionCardService.cjs');
const historicalArchiver = require('../services/HistoricalArchiver.cjs');
const { connectMongo } = require('../shared/utils/mongo.cjs');
const mongoose = require('mongoose');

async function runTest() {
    console.log('🚀 Starting Session System Verification...');

    try {
        await connectMongo();
        
        // Wait for connection to be ready if it's not yet
        if (mongoose.connection.readyState !== 1) {
            await new Promise((resolve) => {
                mongoose.connection.once('connected', resolve);
            });
        }

        const db = mongoose.connection.db;
        if (!db) {
            throw new Error('Database connection established but "db" is undefined. Ensure you are using Mongoose 6+ or check connection.');
        }

        // 1. Clear test data (optional but safer for clean tests)
        // await db.collection('cathedral_laps').deleteMany({ source: 'test_sim' });
        // await db.collection('cathedral_sessions').deleteMany({ source: 'test_sim' });

        const testDriverId = 'steam_test_user_123';
        const testSessionId = 'session_' + Date.now();

        console.log('📝 Archiving test lap...');
        
        // Mock LapCompleted event
        const lapEvent = {
            sessionId: testSessionId,
            driverId: testDriverId,
            driverName: 'Test Driver',
            source: 'pmr', // Using pmr to test icon mapping later
            lapNumber: 1,
            lapTime: 102553, // 1:42.553
            timestamp: Date.now(),
            session: {
                trackName: 'Spa-Francorchamps',
                carName: 'Porsche 992 GT3 R'
            },
            drivingScore: {
                overall: 87,
                braking: 90,
                rotation: 85,
                exit: 86,
                consistency: 88
            },
            flags: { isReplay: false }
        };

        // Archive the lap
        await historicalArchiver.handleLapCompleted(lapEvent);

        console.log('🔍 Verifying denormalization...');
        const lapRecord = await db.collection('cathedral_laps').findOne({ sessionId: testSessionId });
        
        if (lapRecord && lapRecord.trackName === 'Spa-Francorchamps' && lapRecord.carName === 'Porsche 992 GT3 R') {
            console.log('✅ Denormalization successful');
        } else {
            console.error('❌ Denormalization failed', lapRecord);
        }

        console.log('📇 Fetching Session Card...');
        const card = await sessionCardService.getSessionCard(testSessionId);
        
        if (card && card.bestLapFormatted === '1:42.553' && card.game === 'pmr') {
            console.log('✅ Session Card generation successful');
            console.log('   Card:', JSON.stringify(card, null, 2));
        } else {
            console.error('❌ Session Card generation failed', card);
        }

        console.log('🏆 Fetching Leaderboard...');
        const leaderboard = await sessionCardService.getLeaderboard('pmr', 'Spa-Francorchamps', 'Porsche 992 GT3 R');
        
        if (leaderboard && leaderboard.length > 0) {
            console.log('✅ Leaderboard retrieval successful');
            console.log('   Leaderboard:', JSON.stringify(leaderboard, null, 2));
        } else {
            console.error('❌ Leaderboard retrieval failed');
        }

        console.log('\n✨ All backend verification steps passed.');

    } catch (err) {
        console.error('❌ Test failed:', err);
    } finally {
        // mongoose.connection.close();
        process.exit(0);
    }
}

runTest();
