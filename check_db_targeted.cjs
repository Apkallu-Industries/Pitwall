const { MongoClient } = require('mongodb');

async function check() {
    const uri = 'mongodb://127.0.0.1:27017';
    const client = new MongoClient(uri);

    try {
        await client.connect();

        console.log('--- Checking ddre.laps ---');
        const laps = await client.db('ddre').collection('laps')
            .find({})
            .sort({ _id: -1 })
            .limit(1)
            .toArray();
        if (laps.length > 0) console.log(JSON.stringify(laps[0], null, 2));
        else console.log('No laps in ddre.laps');

        console.log('\n--- Checking test.cathedral_laps ---');
        const catLaps = await client.db('test').collection('cathedral_laps')
            .find({})
            .sort({ _id: -1 })
            .limit(1)
            .toArray();
        if (catLaps.length > 0) console.log(JSON.stringify(catLaps[0], null, 2));
        else console.log('No laps in test.cathedral_laps');

        console.log('\n--- Checking ddre.telemetry ---');
        const telemetry = await client.db('ddre').collection('telemetry')
            .find({})
            .sort({ _id: -1 })
            .limit(1)
            .toArray();
        if (telemetry.length > 0) console.log(JSON.stringify(telemetry[0], null, 2));
        else console.log('No telemetry in ddre.telemetry');

    } catch (err) {
        console.error('Error:', err);
    } finally {
        await client.close();
        process.exit(0);
    }
}

check();
