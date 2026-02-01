const { MongoClient } = require('mongodb');

const uri = 'mongodb://localhost:27017';
const dbName = 'ddre';

async function check() {
    const client = new MongoClient(uri);
    try {
        await client.connect();
        console.log('Connected to MongoDB');
        const db = client.db(dbName);

        const collections = await db.listCollections().toArray();
        console.log('Collections:', collections.map(c => c.name).join(', '));

        for (const col of collections) {
            const collection = db.collection(col.name);
            
            // Check for fields with 'ir_' prefix in common fields
            // The user asked strictly for "_ir prefix", but I'll check 'ir_' too as it's common for iRacing.
            
            // Check driverId starting with ir_
            const irDrivers = await collection.find({ driverId: { $regex: /^ir_/ } }).limit(5).toArray();
            if (irDrivers.length > 0) {
                console.log(`\n[${col.name}] Found ${irDrivers.length} docs with driverId starting with 'ir_':`);
                console.log(JSON.stringify(irDrivers[0], null, 2));
            }

            // Check for strict "_ir" prefix in any string field is hard without knowing schema, 
            // but let's check a few common fields if they exist
            const regex = /^_ir/;
            const strictIR = await collection.find({
                $or: [
                    { driverId: { $regex: /^_ir/ } },
                    { name: { $regex: /^_ir/ } },
                    { trackName: { $regex: /^_ir/ } },
                    { carName: { $regex: /^_ir/ } }
                ]
            }).limit(5).toArray();

            if (strictIR.length > 0) {
                console.log(`\n[${col.name}] Found ${strictIR.length} docs with fields starting with '_ir':`);
                console.log(JSON.stringify(strictIR[0], null, 2));
            }

             // Check for game/source = iracing
             const irGame = await collection.find({ 
                 $or: [{ game: 'iracing' }, { source: 'iracing' }]
             }).limit(1).toArray();
             
             if (irGame.length > 0) {
                 console.log(`\n[${col.name}] Contains iRacing data (game/source='iracing'). Sample ID: ${irGame[0]._id}`);
             }
        }

    } catch (e) {
        console.error(e);
    } finally {
        await client.close();
    }
}

check();
