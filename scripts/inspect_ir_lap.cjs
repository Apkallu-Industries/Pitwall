const { MongoClient } = require('mongodb');

const uri = 'mongodb://localhost:27017';
const dbName = 'ddre';

async function inspect() {
    const client = new MongoClient(uri);
    try {
        await client.connect();
        const db = client.db(dbName);

        const lap = await db.collection('cathedral_laps').findOne({ source: 'iracing' });
        console.log('Sample iRacing Lap (cathedral_laps):');
        console.log(JSON.stringify(lap, null, 2));

    } catch (e) {
        console.error(e);
    } finally {
        await client.close();
    }
}

inspect();
