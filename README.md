# IPL Mega Auction — Real-Time Multiplayer War Room

A full-stack, real-time multiplayer **IPL Auction Web Application** built with the **MERN Stack** (`MongoDB`, `Express.js`, `React.js`, `Node.js`) + `Socket.io` and WebRTC live voice chat.

## Features

- **10 Official IPL Franchises & Pre-Assigned GOATs:** `RCB` (Virat Kohli), `CSK` (MS Dhoni), `MI` (Rohit Sharma), `KKR` (Sunil Narine), `SRH` (Pat Cummins), `RR` (Sanju Samson), `PBKS` (Shreyas Iyer), `DC` (Rishabh Pant), `GT` (Shubman Gill), and `LSG` (KL Rahul).
- **88 Real IPL Players Pool:** Seeded into MongoDB Atlas across `BAT`, `BOWL`, `ALL`, and `WK` (Indian & Overseas) with base prices (`₹0.5 Cr`–`₹2.0 Cr`), batting/bowling stats, and T20 ratings.
- **Server-Authoritative Rules Engine:**
  - Starting purse of `₹100 Cr` per team after GOAT retention.
  - Target squad size of `11` players (`1` GOAT + `10` auctioned).
  - Max `4` Overseas players (counts overseas GOATs).
  - Mandatory `1` Wicketkeeper (blocks non-WK bids on final slot if `0` WK).
  - Role caps (`BAT` ≤ 5, `BOWL` ≤ 5, `ALL` ≤ 4, `BOWL + ALL` ≥ 3).
  - Smart budget guard (`remainingSlots * 0.5 Cr` reserve).
  - Anti-self-bid enforcement & dynamic bid increments (`+0.2` / `+0.5` / `+1.0 Cr` + `+2.0 Cr` jump).
- **Real-Time War Room & Concurrency:**
  - In-memory `Map()` room store with synchronous bid validation (zero race conditions).
  - Server-authoritative countdown timer (resets on every valid bid).
  - Instant `sync_state` reconnection sync on browser refresh.
  - Live chat, quick reactions (`🔥`, `💀`, `🔨`, `STEAL!`, `OVERPAY!`), and WebRTC voice chat (mic on/off).
- **Auth & Expanded Multi-Page UI:**
  - Signup / Login / Logout with salted `scrypt` password hashing and HttpOnly session cookies.
  - Pages for **Arena (Home)**, **Players Explorer**, **Franchises & GOATs**, **History & Leaderboard**, **Profile**, **Lobby**, **Live War Room**, and **Final Standings**.
- **Dark + Crimson Red Glassmorphism Aesthetic:** Deep obsidian (`#09090B`), glass cards (`bg-zinc-900/60 backdrop-blur-xl`), crimson accents (`#DC2626`/`#EF4444`), and gold (`#F59E0B`) for prices/`SOLD`/`GOAT`.

## Architecture

```text
React / Vite Client (Vercel)
        │  REST (axios + credentials) & WebSocket (socket.io-client)
        ▼
Node.js + Express + Socket.io Server (Render)
        │  Synchronous Bid Validation (No `await` inside bid checks)
        ▼
In-Memory Room Map()  ◄──►  WebRTC Voice Signaling & Countdown Timer
        │  Async Fire-and-Forget Persistence
        ▼
MongoDB Atlas (Players, AuctionRooms, Users, Sessions)
```

## Automated E2E Test Results (`server/test_auction.js`)

- `PASS [Unit]`: Overseas limit (4/4 incl. GOAT), mandatory WK, and budget guard verified.
- `PASS [Auth]`: Signup, HttpOnly `ipl_session` cookie, `/api/auth/me`, logout invalidation, and login verified.
- `PASS [1]`: Simultaneous team lock race → only 1 client locked `RCB`.
- `PASS [2]`: Simultaneous equal bid → 1 accepted, 1 rejected.
- `PASS [2b]`: Anti-self-bid verified.
- `PASS [3]`: Server timer reset on valid new bid verified.
- `PASS [4]`: Reconnect `sync_state` restored exact live state (player, bid, leader, timer).
- `PASS [5]`: `SOLD` transition at timer=`0` deducted purse and added player to squad.

## Local Development

```bash
# 1. Seed MongoDB
cd server
npm install
node seed.js

# 2. Start Backend (http://localhost:5000)
npm start

# 3. Start Frontend (http://localhost:5173)
cd ../client
npm install
npm run dev
```

## Deployment Environment Variables

### Render (Backend)
- **Root Directory:** `server`
- **Build Command:** `npm install`
- **Start Command:** `npm start`
- **Environment Variables:**
  - `MONGO_URI` — Your MongoDB Atlas connection string
  - `CLIENT_ORIGIN` — Your deployed Vercel URL (e.g. `https://your-app.vercel.app`, comma-separated if multiple)

### Vercel (Frontend)
- **Root Directory:** `client`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Environment Variables:**
  - `VITE_API_URL` — Your deployed Render backend URL (e.g. `https://your-backend.onrender.com`)
