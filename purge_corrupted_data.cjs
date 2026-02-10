const { MongoClient } = require('mongodb');

async function purgeCorruptedData() {
  const client = new MongoClient('mongodb://localhost:27017');
  
  try {
    await client.connect();
    const db = client.db('ddre');
    
    console.log('\n🧹 PURGING CORRUPTED DATA FROM DATABASE...\n');
    
    // 1. Count what we're about to delete
    const corruptedLapsCount = await db.collection('cathedral_laps')
      .countDocuments({ lapTimeMs: { $lte: 0 } });
    
    const iracingSessionsCount = await db.collection('cathedral_sessions')
      .countDocuments({ source: 'iracing' });
    
    console.log('📊 Current State:');
    console.log(`  - Laps with invalid times (0ms): ${corruptedLapsCount}`);
    console.log(`  - iRacing sessions: ${iracingSessionsCount}`);
    
    // 2. Delete corrupted laps (lapTimeMs <= 0)
    console.log('\n🗑️  Deleting laps with invalid lap times...');
    const deletedLaps = await db.collection('cathedral_laps')
      .deleteMany({ lapTimeMs: { $lte: 0 } });
    
    console.log(`✅ Deleted ${deletedLaps.deletedCount} corrupted laps`);
    
    // 3. Delete iRacing sessions (to start fresh)
    console.log('\n🗑️  Deleting iRacing sessions...');
    const deletedSessions = await db.collection('cathedral_sessions')
      .deleteMany({ source: 'iracing' });
    
    console.log(`✅ Deleted ${deletedSessions.deletedCount} iRacing sessions`);
    
    // 4. Show what's left
    const remainingLaps = await db.collection('cathedral_laps')
      .countDocuments({ sessionId: { $regex: '^ir_' } });
    
    const remainingSessions = await db.collection('cathedral_sessions')
      .countDocuments({ source: 'iracing' });
    
    console.log('\n✨ CLEANUP COMPLETE!');
    console.log('📊 Final State:');
    console.log(`  - Remaining iRacing laps: ${remainingLaps}`);
    console.log(`  - Remaining iRacing sessions: ${remainingSessions}`);
    console.log('\n🎯 Database is clean and ready for fresh data!');
    console.log('   Next steps:');
    console.log('   1. Restart DDRE Desktop app');
    console.log('   2. Launch iRacing');
    console.log('   3. Complete some laps');
    console.log('   4. Check the Launcher - you should see proper lap times! 🏁\n');
    
  } catch (err) {
    console.error('❌ Error during cleanup:', err.message);
  } finally {
    await client.close();
  }
}

purgeCorruptedData();
