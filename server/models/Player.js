import mongoose from 'mongoose';

const playerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    role: { type: String, enum: ['BAT', 'BOWL', 'ALL', 'WK'], required: true },
    country: { type: String, required: true, trim: true },
    isOverseas: { type: Boolean, required: true },
    basePrice: { type: Number, required: true, min: 20, max: 200 },
    rating: { type: Number, required: true, min: 60, max: 99 },
    pool: {
      type: String,
      enum: ['Marquee', 'Batters', 'All-Rounders', 'Bowlers', 'Wicketkeepers', 'Uncapped'],
      default: 'Batters'
    },
    set: { type: Number, required: true, default: 1 },
    imageUrl: { type: String, default: '' },
    stats: {
      matches: { type: Number, default: 0 },
      runs: { type: Number, default: 0 },
      strikeRate: { type: Number, default: 0 },
      average: { type: Number, default: 0 },
      wickets: { type: Number, default: 0 },
      economy: { type: Number, default: 0 }
    }
  },
  { timestamps: true }
);

export const Player = mongoose.model('Player', playerSchema);
