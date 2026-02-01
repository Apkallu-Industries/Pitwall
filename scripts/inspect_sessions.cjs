const { MongoClient } = require('mongodb');

const uri = 'mongodb://localhost:27017';
const dbName = 'ddre';

async function inspect() {
    const client = new MongoClient(uri);
    try {
        await client.connect();
        const db = client.db(dbName);

        const sessions = await db.collection('cathedral_sessions').find({}).limit(3).toArray();
        console.log('Sample Sessions (cathedral_sessions):');
        console.log(JSON.stringify(sessions, null, 2));

    } catch (e) {
        console.error(e);
    } finally {
        await client.close();
    }
}

inspect();
