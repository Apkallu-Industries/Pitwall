const mongoose = require('mongoose');

async function connectMongo() {
  const baseUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
  const dbName = 'ddre'; // Unify on the main 'ddre' database

  try {
    // Force the database name usage to prevent scattering to 'test' or 'admin'
    await mongoose.connect(baseUri, {
      dbName: dbName
    });
    console.info('[mongo] Connected to', baseUri, 'DB:', dbName);
  } catch (err) {
    console.error('[mongo] Connection error:', err);
  }
}

module.exports = {
  connectMongo,
  mongoose
};
