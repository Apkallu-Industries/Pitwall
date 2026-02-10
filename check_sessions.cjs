const { MongoClient } = require('mongodb');

async function checkSessions() {
  const client = new MongoClient('mongodb://localhost:27017');
  
  try {
    await client.connect();
    const db = client.db('ddre');
    
    // Check cathedral_sessions
    const sessions = await db.collection('cathedral_sessions')
      .find({ source: 'iracing' })
      .sort({ startedAt: -1 })
      .toArray();
    
    console.log('\n📊 CATHEDRAL SESSIONS FOR IRACING:');
    console.log(`Total sessions found: ${sessions.length}`);
    
    if (sessions.length > 0) {
      console.log('\nSession Details:');
      sessions.forEach(s => {
        console.log(`SessionID: ${s.sessionId}`);
        console.log(`  Track: ${s.trackName || 'Unknown'}`);
        console.log(`  Car: ${s.carName || 'Unknown'}`);
        console.log(`  Started: ${s.startedAt}`);
        console.log('');
      });
    } else {
      console.log('❌ No sessions found in cathedral_sessions!');
      console.log('   This is why the Launcher shows no data.');
    }
    
    // Check what sessionIds exist in laps
    const uniqueSessions = await db.collection('cathedral_laps')
      .distinct('sessionId', { sessionId: { $regex: '^ir_' } });
    
    console.log(`\n📝 Unique session IDs in cathedral_laps: ${uniqueSessions.length}`);
    uniqueSessions.forEach(sid => console.log(`  - ${sid}`));
    
    // For each session in laps, show summary
    console.log('\n📈 LAP SUMMARY BY SESSION (from laps only):');
    for (const sid of uniqueSessions) {
      const laps = await db.collection('cathedral_laps')
        .find({ sessionId: sid })
        .toArray();
      
      const validLaps = laps.filter(l => l.lapTimeMs > 0);
      const bestLap = validLaps.length > 0 
        ? validLaps.reduce((best, lap) => lap.lapTimeMs < best.lapTimeMs ? lap : best)
        : null;
      
      const avgScore = laps.reduce((sum, l) => sum + (l.scoreOverall || 0), 0) / laps.length;
      
      console.log(`\n${sid}:`);
      console.log(`  Total laps: ${laps.length}`);
      console.log(`  Valid laps: ${validLaps.length}`);
      console.log(`  Best lap: ${bestLap ? (bestLap.lapTimeMs / 1000).toFixed(3) + 's' : 'N/A'}`);
      console.log(`  Avg score: ${avgScore.toFixed(1)}%`);
      console.log(`  Track: ${laps[0].trackName || 'Unknown'}`);
    }
    
  } catch (err) {
    console.error('❌ Error:', err.message);
  } finally {
    await client.close();
  }
}

checkSessions();
