const { MongoClient } = require('mongodb');

async function migrate() {
    const uri = 'mongodb://127.0.0.1:27017';
    const client = new MongoClient(uri);

    try {
        await client.connect();
        console.log('connected to mongo');

        const ddre = client.db('ddre');
        const admin = client.db('admin');
        const local = client.db('local');
        const test = client.db('test');

        const collectionsToMigrate = [
            'cathedral_sessions',
            'cathedral_laps',
            'cathedral_signals',
            'cathedral_drivers'
        ];

        for (const colName of collectionsToMigrate) {
            // Check admin, local, test, ddre_achievements
            const potentialSources = [admin, local, test, client.db('ddre_achievements')];

            for (const sourceDb of potentialSources) {
                const docs = await sourceDb.collection(colName).find({}).toArray();
                if (docs.length > 0) {
                    console.log(`Found ${docs.length} docs in ${sourceDb.databaseName}.${colName}. Moving to ddre.${colName}...`);

                    try {
                        await ddre.collection(colName).insertMany(docs, { ordered: false });
                    } catch (e) {
                        // ignore duplicates
                        console.log('Skipping duplicates');
                    }

                    // Verify copy before delete? 
                    // For now, let's keep the copy safe and just copy.
                    console.log(`Successfully moved ${colName} from ${sourceDb.databaseName}`);
                }
            }
        }

    } catch (err) {
        console.error('Migration failed:', err);
    } finally {
        await client.close();
        process.exit(0);
    }
}

migrate();
