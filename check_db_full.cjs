const mongoose = require('mongoose');
const { MongoClient } = require('mongodb');

async function check() {
    const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
    const client = new MongoClient(uri);

    try {
        await client.connect();

        const admin = client.db().admin();
        const dbs = await admin.listDatabases();
        console.log('Available Databases:', dbs.databases.map(d => d.name));

        for (const dbInfo of dbs.databases) {
            const dbName = dbInfo.name;
            if (dbName === 'local' || dbName === 'admin' || dbName === 'config') continue;

            const db = client.db(dbName);
            console.log(`\n--- Database: ${dbName} ---`);
            const collections = await db.listCollections().toArray();
            console.log('Collections:', collections.map(c => c.name));

            for (const colName of collections.map(c => c.name)) {
                if (colName.includes('session') || colName.includes('lap')) {
                    const lastDoc = await db.collection(colName)
                        .find({})
                        .sort({ _id: -1 }) // Sort by ID to find latest if timestamp is missing
                        .limit(1)
                        .toArray();

                    if (lastDoc.length > 0) {
                        console.log(`  Latest in [${colName}]:`, JSON.stringify(lastDoc[0], null, 2));
                    }
                }
            }
        }

    } catch (err) {
        console.error('Error:', err);
    } finally {
        await client.close();
        process.exit(0);
    }
}

check();
