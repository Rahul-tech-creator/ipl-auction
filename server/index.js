import express from 'express';
import http from 'http';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { Server } from 'socket.io';
import { createApiRouter } from './routes/api.js';
import { registerSocketHandlers } from './socket/index.js';

dotenv.config();

const PORT = Number(process.env.PORT) || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/ipl-auction';
const RAW_CLIENT_ORIGIN = (process.env.CLIENT_ORIGIN || '*').trim();

function buildAllowedOrigins(raw) {
  if (!raw || raw === '*') return '*';
  return raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

const allowedOrigins = buildAllowedOrigins(RAW_CLIENT_ORIGIN);

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins === '*') {
      return callback(null, true);
    }
    const normalized = origin.trim().replace(/\/+$/, '');
    if (allowedOrigins.includes(normalized)) {
      return callback(null, true);
    }
    return callback(new Error(`CORS blocked for origin: ${origin}`));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  credentials: true
};

let mongoConnected = false;

async function connectMongo() {
  try {
    await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    mongoConnected = true;
    console.log('MongoDB connected successfully.');
  } catch (err) {
    mongoConnected = false;
    console.warn(`Warning: MongoDB not reachable (${err.message}). Running with in-memory fallback so auctions continue seamlessly.`);
  }
}

const app = express();
app.use(cors(corsOptions));
app.use(express.json());

app.use('/api', createApiRouter({ isMongoConnected: () => mongoConnected }));

const server = http.createServer(app);
const io = new Server(server, {
  cors: corsOptions
});

registerSocketHandlers(io, { isMongoConnected: () => mongoConnected });

async function start() {
  await connectMongo();
  server.listen(PORT, () => {
    console.log(`IPL Auction server running on port ${PORT}`);
  });
}

start();
