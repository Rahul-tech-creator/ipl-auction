import mongoose from 'mongoose';

const squadPlayerSchema = new mongoose.Schema(
  {
    id: String,
    name: String,
    role: { type: String, enum: ['BAT', 'BOWL', 'ALL', 'WK'] },
    country: String,
    isOverseas: Boolean,
    pool: String,
    basePrice: Number,
    soldPrice: Number,
    rating: Number,
    imageUrl: String,
    isGoat: { type: Boolean, default: false },
    stats: {
      matches: Number,
      runs: Number,
      strikeRate: Number,
      average: Number,
      wickets: Number,
      economy: Number
    }
  },
  { _id: false }
);

const teamSchema = new mongoose.Schema(
  {
    code: { type: String, required: true },
    name: { type: String, required: true },
    shortName: String,
    ownerId: String,
    ownerName: String,
    purse: { type: Number, default: 12000 },
    totalSpent: { type: Number, default: 0 },
    overseasCount: { type: Number, default: 0 },
    squadStrength: { type: Number, default: 0 },
    disqualified: { type: Boolean, default: false },
    disqualifiedReason: { type: String, default: '' },
    squad: [squadPlayerSchema]
  },
  { _id: false }
);

const chatMessageSchema = new mongoose.Schema(
  {
    id: String,
    senderName: String,
    teamCode: String,
    text: String,
    type: { type: String, enum: ['chat', 'system', 'reaction'], default: 'chat' },
    timestamp: Number
  },
  { _id: false }
);

const soldHistorySchema = new mongoose.Schema(
  {
    playerName: String,
    role: String,
    isOverseas: Boolean,
    teamCode: String,
    teamName: String,
    soldPrice: Number,
    timestamp: Number
  },
  { _id: false }
);

const auctionRoomSchema = new mongoose.Schema(
  {
    roomCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    hostId: { type: String, required: true },
    hostName: { type: String, required: true },
    status: {
      type: String,
      enum: ['LOBBY', 'REVEAL', 'LIVE', 'PAUSED', 'ACCELERATED_READY', 'COMPLETED', 'CLOSED'],
      default: 'LOBBY'
    },
    teams: [teamSchema],
    unsoldPlayers: [squadPlayerSchema],
    soldHistory: [soldHistorySchema],
    chatLog: [chatMessageSchema],
    currentIndex: { type: Number, default: 0 },
    totalPlayers: { type: Number, default: 0 },
    round: { type: Number, default: 1 },
    completedAt: Date
  },
  { timestamps: true }
);

export const AuctionRoom = mongoose.model('AuctionRoom', auctionRoomSchema);
