// backend/scripts/seedAcademyModules.cjs
// Simple script to seed initial AcademyModule documents into MongoDB.

const mongoose = require('mongoose');
const AcademyModule = require('../models/AcademyModule.cjs');

// Replace with your actual MongoDB connection string or use env var
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/ddre';

const modules = [
  // Axis‑specific modules
  {
    moduleId: 'braking-basics',
    axis: 'braking',
    title: 'Braking Fundamentals',
    description: 'Practice smooth, progressive braking to improve entry speed and stability.',
    baseXp: 150,
    difficulty: 'easy',
    universal: false,
    archetype: null,
    icon: 'brake'
  },
  {
    moduleId: 'steering-precision',
    axis: 'steering',
    title: 'Steering Precision',
    description: 'Focus on smooth steering inputs and minimizing jitter.',
    baseXp: 150,
    difficulty: 'easy',
    universal: false,
    archetype: null,
    icon: 'steering-wheel'
  },
  {
    moduleId: 'throttle-control',
    axis: 'throttle',
    title: 'Throttle Control',
    description: 'Learn to modulate throttle for optimal acceleration and traction.',
    baseXp: 150,
    difficulty: 'easy',
    universal: false,
    archetype: null,
    icon: 'gas-pedal'
  },
  {
    moduleId: 'consistency-lap',
    axis: 'consistency',
    title: 'Lap Consistency',
    description: 'Maintain consistent lap times and driving lines across laps.',
    baseXp: 200,
    difficulty: 'medium',
    universal: false,
    archetype: null,
    icon: 'clock'
  },
  {
    moduleId: 'adaptability-challenge',
    axis: 'adaptability',
    title: 'Adaptability Challenge',
    description: 'Adapt to changing track conditions and car behavior.',
    baseXp: 200,
    difficulty: 'medium',
    universal: false,
    archetype: null,
    icon: 'gear'
  },
  // Archetype‑specific modules (example for "Perfectionist")
  {
    moduleId: 'perfectionist-precision',
    archetype: 'Perfectionist',
    title: 'Precision Discipline',
    description: 'Fine‑tune braking and steering for sub‑0.1s lap improvements.',
    baseXp: 300,
    difficulty: 'hard',
    universal: false,
    axis: null,
    icon: 'target'
  },
  // Universal fundamentals
  {
    moduleId: 'fundamentals-setup',
    universal: true,
    title: 'Setup Fundamentals',
    description: 'Core vehicle setup principles applicable to all cars.',
    baseXp: 100,
    difficulty: 'easy',
    axis: null,
    archetype: null,
    icon: 'wrench'
  }
];

async function seed() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB');
    // Upsert each module to avoid duplicates
    for (const mod of modules) {
      await AcademyModule.updateOne({ moduleId: mod.moduleId }, mod, { upsert: true });
      console.log(`Seeded module: ${mod.moduleId}`);
    }
    console.log('Seeding complete');
  } catch (err) {
    console.error('Seeding error:', err);
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB');
  }
}

seed();
