const { MongoClient } = require('mongodb');

async function checkIRacingLaps() {
  const client = new MongoClient('mongodb://localhost:27017');
  
  try {
    await client.connect();
    const db = client.db('ddre');
    
    // Get all iRacing laps (with ir_ prefix)
    const iracingLaps = await db.collection('cathedral_laps')
      .find({ sessionId: { $regex: '^ir_' } })
      .sort({ completedAt: -1 })
      .toArray();
    
    console.log(`\n✅ Total iRacing laps found: ${iracingLaps.length}`);
    console.log('\nLap# | Time (sec) | Session            | Track                | Date/Time');
    console.log('='.repeat(100));
    
    iracingLaps.forEach(lap => {
      const lapNum = String(lap.lapNumber || '?').padStart(4);
      const time = lap.lapTimeMs > 0 ? (lap.lapTimeMs / 1000).toFixed(3).padStart(10) : '   ---    ';
      const session = (lap.sessionId || 'NULL').substring(0, 18).padEnd(18);
      const track = (lap.trackName || 'Unknown').substring(0, 20).padEnd(20);
      const date = lap.completedAt ? lap.completedAt.toISOString().substring(0, 19).replace('T', ' ') : 'N/A';
      
      console.log(`${lapNum} | ${time} | ${session} | ${track} | ${date}`);
    });
    
    // Group by session
    const sessions = {};
    iracingLaps.forEach(lap => {
      const sid = lap.sessionId || 'NULL';
      if (!sessions[sid]) {
        sessions[sid] = { count: 0, track: lap.trackName, car: lap.carName, lastTime: lap.completedAt };
      }
      sessions[sid].count++;
    });
    
    console.log('\n📊 SESSIONS SUMMARY:');
    Object.entries(sessions).forEach(([sid, info]) => {
      console.log(`${sid}: ${info.count} laps at ${info.track || 'Unknown'} (${info.car || 'Unknown car'})`);
    });
    
  } catch (err) {
    console.error('❌ Error:', err.message);
  } finally {
    await client.close();
  }
}

checkIRacingLaps();
