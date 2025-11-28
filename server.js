// server.js
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());

// Serve static UI files from 'public' or root
app.use(express.static(path.join(__dirname, 'public')));
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));

// In-memory demo state (replace with DB in production)
let state = {
  zones: [
    { id: 'zone-1', type: 'Flood', name: 'Riverside Block A', severity: 'High', peopleAffected: 420, riskLevel: 9, lastUpdated: new Date().toLocaleString(), color: 'red', x: 18, y: 30 },
    { id: 'zone-2', type: 'Earthquake', name: 'Central Plaza', severity: 'Critical', peopleAffected: 1200, riskLevel: 10, lastUpdated: new Date().toLocaleString(), color: 'yellow', x: 52, y: 45 },
    { id: 'zone-3', type: 'Fire', name: 'Industrial Park South', severity: 'Medium', peopleAffected: 90, riskLevel: 6, lastUpdated: new Date().toLocaleString(), color: 'green', x: 72, y: 18 },
  ],
  teams: [
    { id: 'team-1', name: 'Alpha Rescue', status: 'Available' },
    { id: 'team-2', name: 'Bravo Medical', status: 'On Mission' },
    { id: 'team-3', name: 'Charlie Support', status: 'Returning' },
  ],
  resources: {
    ambulances: { total: 12, used: 3 },
    medicalKits: { total: 500, used: 120 },
    foodSupplies: { total: 2000, used: 650 },
    shelters: { total: 30, used: 16 }
  },
  sos: [
    { id: 'sos-1', victim: 'V-0012', location: 'Riverside Block A', status: 'Pending' },
    { id: 'sos-2', victim: 'V-0099', location: 'Central Plaza', status: 'Responding' },
    { id: 'sos-3', victim: 'V-0765', location: 'Industrial Park South', status: 'Pending' }
  ]
};

app.get('/api/state', (req, res) => {
  res.json({ ok: true, ...state });
});

// Dispatch team endpoint
app.post('/api/dispatch', (req, res) => {
  const { teamId, zoneId } = req.body || {};
  const team = state.teams.find(t => t.id === teamId);
  const zone = state.zones.find(z => z.id === zoneId);
  if (!team || !zone) return res.status(400).json({ ok: false, error: 'invalid team or zone' });

  // update team status
  team.status = 'On Mission';

  // mark first matching sos as responding
  const sos = state.sos.find(s => s.location === zone.name && s.status === 'Pending');
  if (sos) sos.status = 'Responding';

  // increment ambulance usage (simple simulation)
  state.resources.ambulances.used = Math.min(state.resources.ambulances.total, state.resources.ambulances.used + 1);

  // update lastUpdated on zone
  zone.lastUpdated = new Date().toLocaleString();
  zone.riskLevel = Math.min(10, zone.riskLevel + 1);

  broadcastState();
  res.json({ ok: true });
});

// Resolve SOS (for demo)
app.post('/api/resolve', (req, res) => {
  const { sosId } = req.body || {};
  const s = state.sos.find(x => x.id === sosId);
  if (!s) return res.status(400).json({ ok:false, error: 'invalid sos' });
  s.status = 'Rescued';
  broadcastState();
  res.json({ ok: true });
});

// Create HTTP server and socket.io
const server = http.createServer(app);
const io = new Server(server);

// On new socket connection, send current state & subscribe
io.on('connection', (socket) => {
  console.log('socket connected', socket.id);
  socket.emit('stateUpdate', state);
  socket.emit('sos', state.sos);
});

// Broadcast state to all sockets
function broadcastState() {
  io.emit('stateUpdate', state);
  io.emit('sos', state.sos);
}

// Simulate periodic updates to state (every 8s)
setInterval(() => {
  // randomly tweak a zone
  const z = state.zones[Math.floor(Math.random() * state.zones.length)];
  if (z) {
    z.riskLevel = Math.max(1, Math.min(10, z.riskLevel + (Math.random() > 0.5 ? 1 : -1)));
    z.lastUpdated = new Date().toLocaleString();
  }

  // randomly add or resolve SOS sometimes
  if (Math.random() > 0.7) {
    state.sos.push({ id: `sos-${Date.now()}`, victim: `V-${Math.floor(Math.random()*9000)+1000}`, location: state.zones[Math.floor(Math.random() * state.zones.length)].name, status: 'Pending' });
    if (state.sos.length > 12) state.sos.shift();
  }

  // broadcast
  broadcastState();
}, 8000);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
