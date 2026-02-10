const { MongoClient } = require('mongodb');

async function check() {
    const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
    const client = new MongoClient(uri);

    try {
        await client.connect();

        console.log(`Connected to Mongo at ${uri}`);

        const dbs = ['ddre', 'ddre_achievements', 'test', 'admin', 'local'];

        for (const dbName of dbs) {
            const db = client.db(dbName);
            const collections = await db.listCollections().toArray();
            console.log(`\n=== Database: ${dbName} ===`);

            for (const col of collections) {
                // Check for sessions or laps
                if (col.name.includes('session') || col.name.includes('lap')) {
                    const count = await db.collection(col.name).countDocuments();
                    const latest = await db.collection(col.name).find().sort({ _id: -1 }).limit(1).toArray();

                    console.log(`  Collection: ${col.name} (Count: ${count})`);
                    if (latest.length > 0) {
                        const doc = latest[0];
                        const time = doc.timestamp || doc.createdAt || doc.completedAt || doc.startedAt || doc._id.getTimestamp();
                        console.log(`    Latest Doc ID: ${doc._id}`);
                        console.log(`    Time: ${time}`);
                        if (doc.score) console.log(`    Score: ${doc.score}`);
                        if (doc.laps) console.log(`    Laps: ${doc.laps}`);
                        if (doc.trackName) console.log(`    Track: ${doc.trackName}`);
                        if (doc.track) console.log(`    Track: ${doc.track}`);
                    }
                }
            }
        }

    } catch (err) {
        console.error('Error:', err);
    } finally {
        await client.close();
    }
}

check();
