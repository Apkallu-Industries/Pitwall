const { MongoClient } = require('mongodb');

const uri = 'mongodb://localhost:27017';
const dbName = 'ddre';

async function checkNapiData() {
    const client = new MongoClient(uri);
    try {
        await client.connect();
        const db = client.db(dbName);

        // 1. Find the most recent 'iracing-napi' session
        const sessions = await db.collection('cathedral_sessions')
            .find({ source: 'iracing-napi' })
            .sort({ startedAt: -1 })
            .limit(1)
            .toArray();

        if (sessions.length === 0) {
            console.log('No sessions found with source: "iracing-napi"');
            return;
        }

        const session = sessions[0];
        console.log('Most Recent iRacing N-API Session:');
        console.log(JSON.stringify(session, null, 2));

        // 2. Find laps for this session
        const laps = await db.collection('cathedral_laps')
            .find({ sessionId: session.sessionId })
            .sort({ lapNumber: 1 })
            .toArray();

        console.log(`\nFound ${laps.length} laps for session ${session.sessionId}`);

        if (laps.length > 0) {
            // Check for "cleanliness"
            const sampleLap = laps[laps.length - 1]; // Check the last one
            console.log('\nSample Lap (Last Lap):');
            console.log(JSON.stringify(sampleLap, null, 2));
            
            // Analyze fields
            const validLaps = laps.filter(l => l.isValid && l.lapTimeMs > 0);
            const cornersPresent = laps.filter(l => l.corners && l.corners.length > 0);
            
            console.log('\n--- Analysis ---');
            console.log(`Total Laps: ${laps.length}`);
            console.log(`Valid Laps: ${validLaps.length}`);
            console.log(`Laps with Corner Data: ${cornersPresent.length}`);
        } else {
             // Fallback: Check if there are ANY laps with source 'iracing-napi' just in case sessionId linkage is weird
             const randomNapiLaps = await db.collection('cathedral_laps')
                .find({ source: 'iracing-napi' })
                .limit(1)
                .toArray();
             
             if (randomNapiLaps.length > 0) {
                 console.log("\nFound laps with source='iracing-napi' but they didn't match the session ID. Here is one:");
                 console.log(JSON.stringify(randomNapiLaps[0], null, 2));
             } else {
                 console.log("\nNo laps found with source='iracing-napi' either.");
             }
        }

        // 3. Reverse check: The 'ir_' sessionId lap I found earlier
        const irLap = await db.collection('cathedral_laps').findOne({ sessionId: { $regex: /^ir_/ } });
        if (irLap) {
            console.log(`\n--- Comparison: Found a lap with 'ir_' style SessionID: ${irLap.sessionId} ---`);
            const matchingSession = await db.collection('cathedral_sessions').findOne({ sessionId: irLap.sessionId });
            if (matchingSession) {
                console.log("Found matching session for it!");
                console.log(matchingSession);
            } else {
                console.log("No matching session found in 'cathedral_sessions' for this lap.");
            }
        }

    } catch (e) {
        console.error(e);
    } finally {
        await client.close();
    }
}

checkNapiData();
