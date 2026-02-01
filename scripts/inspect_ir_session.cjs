const { MongoClient } = require('mongodb');

const uri = 'mongodb://localhost:27017';
const dbName = 'ddre';

async function inspect() {
    const client = new MongoClient(uri);
    try {
        await client.connect();
        const db = client.db(dbName);

        const session = await db.collection('cathedral_sessions').findOne({ source: 'iracing' });
        console.log('Sample iRacing Session (cathedral_sessions):');
        console.log(JSON.stringify(session, null, 2));

    } catch (e) {
        console.error(e);
    } finally {
        await client.close();
    }
}

inspect();
