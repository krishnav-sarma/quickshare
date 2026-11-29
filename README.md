# ⚡ QuickShare
 
Instant, temporary text and file sharing between devices. Open a room, scan the QR code on another device, and share. No accounts, no installs, no database. Rooms delete themselves after 30 minutes of inactivity.
 
Built for the classic problem: **phone → college computer** without logging into anything.
 
## Features
 
- **Temporary rooms**: 12-character unguessable IDs, QR code, copyable code and link
- **Join two ways**: scan the QR (in-browser camera) or type the room code
- **Real-time text**: multiline and code-friendly, with sender name and timestamp, one-click copy
- **File sharing**: drag-and-drop or picker, upload progress, type icons, download and delete; **10 MB max per file**, enforced on client and server
- **Live status**: connected/disconnected indicator, device count, connection and upload errors
- **Auto cleanup**: idle rooms expire after 30 minutes, and manual close deletes everything immediately, including files on disk
- **Responsive dark UI**: phone, tablet and desktop (Vertex design system)
## Tech stack
 
| Layer | Tools |
|---|---|
| Client | React 18, Vite, React Router, Socket.IO client, `qrcode`, `html5-qrcode`, Lucide icons, custom CSS |
| Server | Node.js, Express, Socket.IO, Multer |
| Storage | In-memory rooms + temporary files in `server/uploads/` |
 
## Quick start
 
Requires **Node.js 18+**.
 
```bash
git clone <your-repo-url> quickshare && cd quickshare
 
# terminal 1: backend (http://localhost:3001)
cd server && npm install && npm start
 
# terminal 2: frontend (http://localhost:5173)
cd client && npm install && npm run dev
```
 
### Use it across devices
 
1. Find your computer's LAN IP (`ipconfig` on Windows, `ifconfig` / `ip a` on macOS/Linux).
2. Open `http://<LAN-IP>:5173` **on the computer**, not `localhost`. The QR code encodes whatever address the page was opened with, so `localhost` would be useless to a phone.
3. Create a room, scan the QR with the phone, and share.
4. Both devices must be on the same network, and your firewall must allow ports `5173` and `3001`.
### Single-port production mode
 
```bash
cd client && npm install && npm run build
cd ../server && npm install && npm start     # serves the built client + API on :3001
```
 
## Configuration
 
Set these as environment variables when starting the server:
 
| Variable | Default | Description |
|---|---|---|
| `PORT` | `3001` | Server port |
| `MAX_FILE_MB` | `10` | Server-side max upload size |
| `ROOM_TTL_MIN` | `30` | Minutes of inactivity before a room expires |
 
```bash
PORT=8080 ROOM_TTL_MIN=60 npm start
```
 
> `server/.env.example` documents the variables. The server does **not** load `.env` automatically. Pass them inline, export them, or add `dotenv`.
> The client's displayed limit is `MAX_MB` in `client/src/lib/util.js`. Keep it in sync if you change `MAX_FILE_MB`.
 
## Camera / QR scanning on HTTP
 
Browsers only allow camera access on **HTTPS or `localhost`**. On a plain-HTTP LAN address the in-app scanner will not start. Options:
 
- Scan the room's QR with the phone's **native camera app** (works on HTTP).
- Type the 12-character room code instead.
- Serve over HTTPS, e.g. `cloudflared tunnel --url http://localhost:3001` or `ngrok http 3001`, then open the tunnel URL on the computer.
The clipboard also falls back to a legacy copy method on HTTP, so copy buttons still work.
 
## Project structure
 
```
quickshare/
├── client/
│   ├── index.html
│   ├── vite.config.js          # dev proxy: /api and /socket.io → :3001
│   └── src/
│       ├── main.jsx            # router
│       ├── styles.css          # Vertex design tokens + components
│       ├── pages/
│       │   ├── Home.jsx        # create / join
│       │   └── Room.jsx        # QR, text, files, history, status
│       ├── components/
│       │   └── QRScanner.jsx   # camera scanner modal
│       └── lib/util.js         # socket, upload (XHR progress), copy, helpers
├── server/
│   ├── server.js               # Express + Socket.IO + Multer + sweeper
│   ├── uploads/                # temp files, wiped on start
│   └── .env.example
└── README.md
```
 
## How it works
 
1. `POST /api/rooms` creates a room in memory and returns its ID.
2. Clients open `/r/<id>` and emit `room:join` over Socket.IO. The server replies with current messages, files and device count.
3. Text goes through the socket, and files go through HTTP upload. Both are broadcast to every device in the room.
4. A sweeper runs every 30 s and deletes rooms idle longer than the TTL, along with their files.
### REST API
 
| Method | Path | Purpose |
|---|---|---|
| `POST` | `/api/rooms` | Create room → `{ id }` |
| `GET` | `/api/rooms/:id` | Validate room → `{ id, devices }` or `404` |
| `DELETE` | `/api/rooms/:id` | Close room and delete files |
| `POST` | `/api/rooms/:id/files` | Upload one file (`multipart`, field `file`) |
| `GET` | `/api/rooms/:id/files/:fid` | Download file |
| `DELETE` | `/api/rooms/:id/files/:fid` | Delete file |
 
### Socket events
 
| Direction | Event | Payload |
|---|---|---|
| client → server | `room:join` | `{ roomId, name }` (ack with full room state) |
| client → server | `message:send` | `{ text }` |
| server → client | `room:presence` | device count |
| server → client | `message:new` | message object |
| server → client | `file:added` / `file:removed` | file metadata / file ID |
| server → client | `room:closed` | `"closed"` or `"expired"` |
 
## Security notes
 
- Room IDs: 12 chars from a 31-symbol alphabet via `crypto.randomInt` (~59 bits). Anyone with the ID or link can join, so treat it as the secret and don't post it publicly.
- Uploads: size checked via `Content-Length` precheck and Multer limit, extension allowlist, sanitized display names, random on-disk names (original names never touch the filesystem), and files only reachable through their own room.
- Downloads are forced attachments with `X-Content-Type-Options: nosniff`, so uploaded HTML won't execute in the app's origin.
- Text is rendered as plain text, never as HTML.
- There is **no auth, rate limiting, or virus scanning**. It's built for casual use on trusted networks. Add rate limits and TLS before exposing it publicly.
### Allowed file types
 
`pdf doc docx txt md rtf odt csv xls xlsx ppt pptx png jpg jpeg webp gif zip js jsx ts tsx html css json xml yml yaml py java c cpp h sql sh`
 
Edit the `ALLOWED` set in `server/server.js` to change it.
 
## Limitations
 
- Rooms and messages live in memory. A server restart wipes everything.
- Single server instance only. Scaling out would need Redis or similar for rooms and shared storage for files.
- Expiry counts message, file, join and download activity. An open but idle tab does not keep a room alive.
- Message history is capped at the latest 200 messages per room.
## Troubleshooting
 
| Problem | Fix |
|---|---|
| Phone can't open the link | You opened the app via `localhost`. Reopen via the LAN IP and recreate the room. |
| Phone still can't connect | Same Wi-Fi? Firewall allowing 5173 / 3001? |
| "Camera unavailable" | Needs HTTPS or `localhost`. See the camera section above. |
| Status stuck on "Connection error" | Backend isn't running on `:3001`. |
| Upload rejected | Over 10 MB or file type not in the allowlist. |
| "Room does not exist or has expired" | Room idle past 30 min, closed, or the server restarted. Create a new one. |
 
## Scripts
 
| Where | Command | Does |
|---|---|---|
| `server/` | `npm start` | Run server |
| `server/` | `npm run dev` | Run with auto-restart (`node --watch`) |
| `client/` | `npm run dev` | Vite dev server |
| `client/` | `npm run build` | Production build to `client/dist` |
| `client/` | `npm run preview` | Preview production build |
 
## License
 
MIT, or your choice.
 