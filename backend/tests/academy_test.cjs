// backend/tests/academy_test.cjs
// Simple verification script for the Teaching Engine backend.
// It connects to MongoDB, loads the module library, and prints the result.

const mongoose = require('mongoose');
const AcademyRouter = require('../router/AcademyRouter.cjs');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/ddre';

async function run() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB');
    const libResult = await AcademyRouter.getModuleLibrary();
    console.log('Module library result:', libResult);
  } catch (e) {
    console.error('Error during test:', e);
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected');
  }
}

run();
