const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const { Server } = require('socket.io');
const ORIGIN = process.env.CORS_ORIGIN || '*';

const PORT = process.env.PORT || 3001;
const MAX = (Number(process.env.MAX_FILE_MB) || 10) * 1024 * 1024;
const TTL = (Number(process.env.ROOM_TTL_MIN) || 30) * 60 * 1000;
const UPLOADS = path.join(__dirname, 'uploads');
const ALPHA = 'abcdefghjkmnpqrstuvwxyz23456789';
const ID_RE = /^[a-z2-9]{12}$/;
const ALLOWED = new Set(['pdf','doc','docx','txt','md','rtf','odt','csv','xls','xlsx','ppt','pptx','png','jpg','jpeg','webp','gif','zip','js','jsx','ts','tsx','html','css','json','xml','yml','yaml','py','java','c','cpp','h','sql','sh']);

const rooms = new Map(); // id -> room
fs.rmSync(UPLOADS, { recursive: true, force: true });
fs.mkdirSync(UPLOADS, { recursive: true });

const newId = () => Array.from({ length: 12 }, () => ALPHA[crypto.randomInt(ALPHA.length)]).join('');
const touch = (r) => (r.lastActive = Date.now());
const fixName = (n) => Buffer.from(n, 'latin1').toString('utf8').replace(/[\\/\0<>:"|?*\x00-\x1f]/g, '_').slice(0, 150);
const pub = (f) => ({ id: f.id, name: f.name, size: f.size, at: f.at, by: f.by });
const roomView = (r) => ({ id: r.id, createdAt: r.createdAt, messages: r.messages, files: r.files.map(pub), devices: r.sockets.size });

function closeRoom(id, reason) {
  const r = rooms.get(id);
  if (!r) return;
  io.to(id).emit('room:closed', reason);
  io.in(id).socketsLeave(id);
  rooms.delete(id);
  fs.rm(path.join(UPLOADS, id), { recursive: true, force: true }, () => {});
}
setInterval(() => {
  for (const r of rooms.values()) if (Date.now() - r.lastActive > TTL) closeRoom(r.id, 'expired');
}, 30 * 1000).unref();

const app = express();
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 1e6, cors: { origin: ORIGIN } });

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set('Access-Control-Allow-Origin', ORIGIN);
  res.set('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type,x-device-name');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
app.use((req, res, next) => { res.set('X-Content-Type-Options', 'nosniff'); next(); });

app.post('/api/rooms', (req, res) => {
  let id; do id = newId(); while (rooms.has(id));
  rooms.set(id, { id, createdAt: Date.now(), lastActive: Date.now(), messages: [], files: [], sockets: new Set() });
  res.json({ id });
});
const getRoom = (req, res, next) => {
  const r = ID_RE.test(req.params.id) && rooms.get(req.params.id);
  if (!r) return res.status(404).json({ error: 'Room does not exist or has expired.' });
  req.room = r; next();
};
app.get('/api/rooms/:id', getRoom, (req, res) => res.json({ id: req.room.id, devices: req.room.sockets.size }));
app.delete('/api/rooms/:id', getRoom, (req, res) => { closeRoom(req.room.id, 'closed'); res.json({ ok: true }); });

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, f, cb) => {
      const r = ID_RE.test(req.params.id) && rooms.get(req.params.id);
      if (!r) return cb(new Error('ROOM_NOT_FOUND'));
      const d = path.join(UPLOADS, r.id); fs.mkdirSync(d, { recursive: true }); cb(null, d);
    },
    filename: (req, f, cb) => cb(null, crypto.randomBytes(16).toString('hex') + '.bin'),
  }),
  limits: { fileSize: MAX, files: 1 },
  fileFilter: (req, f, cb) => {
    f.originalname = fixName(f.originalname);
    const ext = path.extname(f.originalname).slice(1).toLowerCase();
    cb(ALLOWED.has(ext) ? null : new Error('BAD_TYPE'), ALLOWED.has(ext));
  },
});

app.post('/api/rooms/:id/files', getRoom, (req, res, next) => {
  if (Number(req.headers['content-length']) > MAX + 64 * 1024) return res.status(413).json({ error: `File exceeds ${MAX / 1048576} MB limit.` });
  next();
}, upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file received.' });
  const r = req.room;
  let by = 'Device'; try { by = decodeURIComponent(req.headers['x-device-name'] || 'Device').slice(0, 40); } catch {}
  const f = { id: crypto.randomBytes(8).toString('hex'), name: req.file.originalname, size: req.file.size, at: Date.now(), by, disk: req.file.path };
  if (!rooms.has(r.id)) { fs.rm(f.disk, () => {}); return res.status(404).json({ error: 'Room closed.' }); }
  r.files.push(f); touch(r);
  io.to(r.id).emit('file:added', pub(f));
  res.json(pub(f));
});

app.get('/api/rooms/:id/files/:fid', getRoom, (req, res) => {
  const f = req.room.files.find((x) => x.id === req.params.fid);
  if (!f) return res.status(404).json({ error: 'File not found.' });
  touch(req.room);
  res.download(f.disk, f.name);
});
app.delete('/api/rooms/:id/files/:fid', getRoom, (req, res) => {
  const r = req.room, i = r.files.findIndex((x) => x.id === req.params.fid);
  if (i < 0) return res.status(404).json({ error: 'File not found.' });
  const [f] = r.files.splice(i, 1); fs.rm(f.disk, () => {}); touch(r);
  io.to(r.id).emit('file:removed', f.id);
  res.json({ ok: true });
});

app.use((err, req, res, next) => {
  if (!err) return next();
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: `File exceeds ${MAX / 1048576} MB limit.` });
  if (err.message === 'BAD_TYPE') return res.status(415).json({ error: 'File type not allowed.' });
  if (err.message === 'ROOM_NOT_FOUND') return res.status(404).json({ error: 'Room does not exist or has expired.' });
  console.error(err); res.status(500).json({ error: 'Server error.' });
});

io.on('connection', (socket) => {
  let room = null;
  socket.on('room:join', ({ roomId, name } = {}, ack) => {
    const r = ID_RE.test(roomId) && rooms.get(roomId);
    if (!r) return ack?.({ ok: false, error: 'Room does not exist or has expired.' });
    if (room) room.sockets.delete(socket.id);
    room = r; socket.data.name = String(name || 'Device').slice(0, 40);
    socket.join(r.id); r.sockets.add(socket.id); touch(r);
    io.to(r.id).emit('room:presence', r.sockets.size);
    ack?.({ ok: true, room: roomView(r) });
  });
  socket.on('message:send', ({ text } = {}, ack) => {
    if (!room || typeof text !== 'string' || !text.trim()) return ack?.({ ok: false, error: 'Empty message.' });
    if (text.length > 100000) return ack?.({ ok: false, error: 'Text too long (100k max).' });
    const m = { id: crypto.randomBytes(8).toString('hex'), name: socket.data.name, text, at: Date.now() };
    room.messages.push(m); if (room.messages.length > 200) room.messages.shift();
    touch(room); io.to(room.id).emit('message:new', m); ack?.({ ok: true });
  });
  socket.on('disconnect', () => {
    if (room && rooms.has(room.id)) { room.sockets.delete(socket.id); io.to(room.id).emit('room:presence', room.sockets.size); }
  });
});

const dist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}
server.listen(PORT, '0.0.0.0', () => console.log(`QuickShare server on :${PORT}`));
