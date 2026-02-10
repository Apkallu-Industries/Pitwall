/**
 * Purge all Cathedral data from MongoDB
 */

const { MongoClient } = require('mongodb');

const MONGO_URI = 'mongodb://localhost:27017';
const DB_NAME = 'ddre';

async function purgeAllData() {
  const client = new MongoClient(MONGO_URI);
  
  try {
    await client.connect();
    console.log('📡 Connected to MongoDB');
    
    const db = client.db(DB_NAME);
    
    // Delete all laps
    const lapsResult = await db.collection('cathedral_laps').deleteMany({});
    console.log(`🗑️  Deleted ${lapsResult.deletedCount} laps from cathedral_laps`);
    
    // Delete all sessions
    const sessionsResult = await db.collection('cathedral_sessions').deleteMany({});
    console.log(`🗑️  Deleted ${sessionsResult.deletedCount} sessions from cathedral_sessions`);
    
    console.log('✅ Database purged successfully - ready for fresh data');
    
  } catch (error) {
    console.error('❌ Error purging database:', error);
  } finally {
    await client.close();
  }
}

purgeAllData();
