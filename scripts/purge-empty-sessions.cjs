/**
 * Purge Empty Sessions Script
 * 
 * Removes sessions that have no valid laps recorded.
 * These are leftover from the legacy Koffi adapter that didn't properly record lap data.
 * Now using the N-API adapter, we only keep sessions with actual telemetry.
 */

const { MongoClient } = require('mongodb');

const MONGODB_URI = 'mongodb://127.0.0.1:27017';
const DB_NAME = 'ddre';
const STEAM_ID = '76561197996692041';

async function purgeEmptySessions() {
  const client = await MongoClient.connect(MONGODB_URI);
  const db = client.db(DB_NAME);
  
  console.log('\n╔══════════════════════════════════════════════════════════════╗');
  console.log('║          SESSION PURGE - Cleaning Legacy Empty Data          ║');
  console.log('╚══════════════════════════════════════════════════════════════╝\n');

  // 1. Get all sessions for this user
  const allSessions = await db.collection('sessions')
    .find({ steamId: STEAM_ID })
    .toArray();
  
  console.log(`📊 Total sessions found: ${allSessions.length}`);

  // 2. Get all session IDs that have at least one lap
  const sessionsWithLaps = await db.collection('laps').distinct('sessionId', { 
    steamId: STEAM_ID 
  });
  
  console.log(`✅ Sessions with recorded laps: ${sessionsWithLaps.length}`);

  // 3. Find sessions without any laps
  const sessionsToDelete = allSessions.filter(s => !sessionsWithLaps.includes(s.sessionId));
  
  console.log(`🗑️  Sessions without laps (to purge): ${sessionsToDelete.length}`);

  if (sessionsToDelete.length === 0) {
    console.log('\n✨ No empty sessions to purge. Database is clean!');
    await client.close();
    return;
  }

  // 4. Show breakdown by game
  const byGame = {};
  sessionsToDelete.forEach(s => {
    byGame[s.game] = (byGame[s.game] || 0) + 1;
  });
  
  console.log('\n📋 Empty sessions by game:');
  Object.entries(byGame).forEach(([game, count]) => {
    console.log(`   ${game}: ${count} empty sessions`);
  });

  // 5. Show a few examples of what will be deleted
  console.log('\n📝 Sample sessions to be purged:');
  sessionsToDelete.slice(0, 5).forEach(s => {
    console.log(`   - ${s.sessionId.substring(0, 30)}... | ${s.trackName} | ${new Date(s.startTime).toLocaleDateString()}`);
  });
  if (sessionsToDelete.length > 5) {
    console.log(`   ... and ${sessionsToDelete.length - 5} more`);
  }

  // 6. Delete the empty sessions
  const sessionIdsToDelete = sessionsToDelete.map(s => s.sessionId);
  
  console.log('\n🔥 Purging empty sessions...');
  
  const deleteResult = await db.collection('sessions').deleteMany({
    sessionId: { $in: sessionIdsToDelete }
  });
  
  console.log(`\n✅ Purged ${deleteResult.deletedCount} empty sessions`);

  // 7. Verify remaining sessions
  const remainingSessions = await db.collection('sessions').countDocuments({ steamId: STEAM_ID });
  const remainingLaps = await db.collection('laps').countDocuments({ steamId: STEAM_ID });
  
  console.log('\n═══════════════════════════════════════════════════════════════');
  console.log('📊 FINAL DATABASE STATE:');
  console.log(`   Sessions with lap data: ${remainingSessions}`);
  console.log(`   Total laps recorded: ${remainingLaps}`);
  console.log('═══════════════════════════════════════════════════════════════\n');

  await client.close();
}

// Also clean up the old cathedral collections if they exist
async function cleanupCathedralCollections() {
  const client = await MongoClient.connect(MONGODB_URI);
  const db = client.db(DB_NAME);
  
  console.log('\n🏛️  Checking for legacy cathedral collections...');
  
  const collections = await db.listCollections().toArray();
  const cathedralCollections = collections
    .map(c => c.name)
    .filter(name => name.startsWith('cathedral_'));
  
  if (cathedralCollections.length > 0) {
    console.log(`   Found ${cathedralCollections.length} cathedral collections:`);
    cathedralCollections.forEach(name => console.log(`   - ${name}`));
    
    // Count documents in each before dropping
    for (const name of cathedralCollections) {
      const count = await db.collection(name).countDocuments();
      console.log(`   ${name}: ${count} documents`);
    }
    
    // Ask for confirmation via environment variable or just report
    console.log('\n   ⚠️  To drop these collections, run with DROP_CATHEDRAL=true');
    
    if (process.env.DROP_CATHEDRAL === 'true') {
      for (const name of cathedralCollections) {
        await db.collection(name).drop();
        console.log(`   ✅ Dropped ${name}`);
      }
    }
  } else {
    console.log('   No cathedral collections found.');
  }
  
  await client.close();
}

async function main() {
  try {
    await purgeEmptySessions();
    await cleanupCathedralCollections();
    console.log('🎉 Purge complete!\n');
  } catch (error) {
    console.error('❌ Error during purge:', error);
    process.exit(1);
  }
}

main();
