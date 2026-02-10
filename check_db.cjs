const mongoose = require('mongoose');
const { connectMongo } = require('./shared/utils/mongo.cjs');

async function check() {
    try {
        await connectMongo();
        const db = mongoose.connection.db;

        console.log('--- Checking cathedral_sessions (HistoricalArchiver) ---');
        const lastCathedralSession = await db.collection('cathedral_sessions')
            .find({})
            .sort({ startedAt: -1 })
            .limit(1)
            .toArray();

        if (lastCathedralSession.length > 0) {
            console.log('Last Cathedral Session:', JSON.stringify(lastCathedralSession[0], null, 2));
        } else {
            console.log('No sessions found in cathedral_sessions.');
        }

        console.log('\n--- Checking cathedral_laps ---');
        const lastLap = await db.collection('cathedral_laps')
            .find({})
            .sort({ completedAt: -1 })
            .limit(1)
            .toArray();

        if (lastLap.length > 0) {
            console.log('Last Recorded Lap:', JSON.stringify(lastLap[0], null, 2));
        } else {
            console.log('No laps found in cathedral_laps.');
        }

        // Also check the 'ddre' database if it exists, as PersistenceService uses it
        // But the mongo.cjs usually points to one target. 
        // Let's see if we can peek at other collections in the same DB first.
        const collections = await db.listCollections().toArray();
        console.log('\nAvailable collections in ' + db.databaseName + ':', collections.map(c => c.name).join(', '));

    } catch (err) {
        console.error('Error:', err);
    } finally {
        await mongoose.disconnect();
        process.exit(0);
    }
}

check();
