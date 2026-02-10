const { MongoClient } = require('mongodb');

async function checkLaps() {
  const client = new MongoClient('mongodb://localhost:27017');
  
  try {
    await client.connect();
    const db = client.db('ddre');
    
    // Count total laps
    const cathedralCount = await db.collection('cathedral_laps').countDocuments();
    const legacyCount = await db.collection('laps').countDocuments();
    
    console.log('\n📊 LAP COUNTS:');
    console.log(`Cathedral Laps: ${cathedralCount}`);
    console.log(`Legacy Laps: ${legacyCount}`);
    
    // Get recent laps
    const recentLaps = await db.collection('cathedral_laps')
      .find({})
      .sort({ createdAt: -1 })
      .limit(25)
      .toArray();
    
    console.log(`\n📝 RECENT LAPS (${recentLaps.length} shown):`);
    console.log('SessionID            | Lap# | LapTime    | Track                | Created');
    console.log('='.repeat(100));
    
    recentLaps.forEach(d => {
      const sessionId = (d.sessionId || 'NULL').substring(0, 20).padEnd(20);
      const lapNum = String(d.lapNumber || '?').padEnd(4);
      const lapTime = String(d.lapTime || 'N/A').substring(0, 10).padEnd(10);
      const track = (d.trackName || 'Unknown').substring(0, 20).padEnd(20);
      const created = d.createdAt ? d.createdAt.toISOString().substring(0, 19) : 'N/A';
      
      console.log(`${sessionId} | ${lapNum} | ${lapTime} | ${track} | ${created}`);
    });
    
    // Count by session
    const sessions = await db.collection('cathedral_laps')
      .aggregate([
        { $match: { sessionId: { $ne: null } } },
        { $group: { _id: '$sessionId', count: { $sum: 1 }, lastLap: { $max: '$createdAt' } } },
        { $sort: { lastLap: -1 } },
        { $limit: 10 }
      ])
      .toArray();
    
    console.log(`\n📋 SESSIONS WITH LAP COUNTS:`);
    sessions.forEach(s => {
      console.log(`${s._id}: ${s.count} laps (last: ${s.lastLap.toISOString().substring(0, 19)})`);
    });
    
  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    await client.close();
  }
}

checkLaps();
