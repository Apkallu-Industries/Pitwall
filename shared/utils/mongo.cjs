const mongoose = require('mongoose');

async function connectMongo() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ddre_achievements';
  try {
    await mongoose.connect(uri);
    console.info('[mongo] Connected to', uri);
  } catch (err) {
    console.error('[mongo] Connection error:', err);
    process.exit(1);
  }
}

module.exports = {
  connectMongo,
  mongoose
};
