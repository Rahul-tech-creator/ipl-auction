import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { Player } from './models/Player.js';
import { SEED_PLAYERS } from './data/players.js';

dotenv.config();

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/ipl-auction';

async function seed() {
  try {
    await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    await Player.deleteMany({});
    const inserted = await Player.insertMany(SEED_PLAYERS);
    console.log(`Seeded ${inserted.length} IPL players into MongoDB.`);
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.warn(`Seed skipped: MongoDB unavailable (${err.message}). Server will use in-memory player catalog.`);
    process.exit(0);
  }
}

seed();
