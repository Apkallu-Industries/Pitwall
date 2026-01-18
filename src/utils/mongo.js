// src/utils/mongo.js
import mongoose from 'mongoose';

export async function connectMongo() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ddre_achievements';
  try {
    // Modern MongoDB driver (4.0+) no longer requires/supports deprecated options
    await mongoose.connect(uri);
    console.info('[mongo] Connected to', uri);
  } catch (err) {
    console.error('[mongo] Connection error:', err);
    process.exit(1);
  }
}

export default mongoose;
