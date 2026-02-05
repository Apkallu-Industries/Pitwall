const { MongoClient } = require('mongodb');

async function testQueries() {
  const client = await MongoClient.connect('mongodb://127.0.0.1:27017');
  const db = client.db('ddre');
  const steamId = '76561197996692041';

  console.log('\n=== Testing steamId-based queries ===\n');

  // 1. Per-game scores
  const perGamePipeline = [
    { $match: { steamId: steamId } },
    { $sort: { bestLapTime: 1 } },
    {
      $group: {
        _id: '$game',
        bestLapTime: { $min: '$bestLapTime' },
        totalLaps: { $sum: '$totalLaps' },
        sessionCount: { $sum: 1 },
        totalDriveTime: { 
          $sum: { 
            $subtract: [
              { $ifNull: ['$endTime', '$startTime'] }, 
              '$startTime'
            ] 
          } 
        }
      }
    }
  ];
  const perGameResults = await db.collection('sessions').aggregate(perGamePipeline).toArray();
  console.log('1. Per-game scores:');
  perGameResults.forEach(r => {
    console.log(`   ${r._id}: ${r.sessionCount} sessions, ${r.totalLaps} laps`);
  });

  // 2. Switchboard stats from laps
  const lapsCount = await db.collection('laps').countDocuments({ steamId, isValid: true });
  console.log(`\n2. Total valid laps: ${lapsCount}`);

  // 3. Last session for IRacing
  const lastSession = await db.collection('sessions')
    .find({ game: 'IRacing' })
    .sort({ startTime: -1 })
    .limit(1)
    .toArray();
  if (lastSession[0]) {
    const s = lastSession[0];
    console.log(`\n3. Last IRacing session:`);
    console.log(`   Track: ${s.trackName}`);
    console.log(`   Car: ${s.carModel}`);
    console.log(`   Date: ${new Date(s.startTime).toLocaleDateString()}`);
  }

  // 4. Session count by game
  const sessionsByGame = await db.collection('sessions').aggregate([
    { $match: { steamId } },
    { $group: { _id: '$game', count: { $sum: 1 } } }
  ]).toArray();
  console.log('\n4. Sessions by game:');
  sessionsByGame.forEach(g => console.log(`   ${g._id}: ${g.count}`));

  await client.close();
  console.log('\n✓ All queries successful!');
}

testQueries().catch(console.error);
