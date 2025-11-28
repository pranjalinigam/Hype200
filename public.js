// public/main.js
// Frontend logic: fetch initial state, render, connect socket.io for real-time updates

const apiRoot = '/api';

const state = {
  zones: [],
  teams: [],
  resources: {},
  sos: []
};

const socket = io(); // default connection to server that served page

// Initialize UI
document.addEventListener('DOMContentLoaded', async () => {
  document.getElementById('year').textContent = new Date().getFullYear();

  await loadState();
  renderAll();
  setupEventListeners();

  // socket listeners for real-time updates
  socket.on('stateUpdate', (partial) => {
    applyUpdate(partial);
    renderAll();
    setupEventListeners();
  });

  socket.on('sos', (sos) => {
    state.sos = sos;
    renderSOS();
  });
});

function setupEventListeners() {
  // Basic UI events
  const autoAllocBtn = document.getElementById('auto-allocate');
  const openDetailBtn = document.getElementById('open-detail');
  const fullmapBtn = document.getElementById('btn-fullmap');
  
  if (autoAllocBtn) {
    autoAllocBtn.removeEventListener('click', autoAllocate);
    autoAllocBtn.addEventListener('click', autoAllocate);
  }
  
  if (openDetailBtn) {
    openDetailBtn.removeEventListener('click', detailClick);
    openDetailBtn.addEventListener('click', detailClick);
  }
  
  if (fullmapBtn) {
    fullmapBtn.removeEventListener('click', openFullScreenMap);
    fullmapBtn.addEventListener('click', openFullScreenMap);
  }
  
  // Alert card click handlers - IMPORTANT
  document.querySelectorAll('[data-zone-id]').forEach(card => {
    // Remove old listeners
    card.removeEventListener('click', handleZoneCardClick);
    // Add new listener
    card.addEventListener('click', handleZoneCardClick);
  });
  
  console.log('Event listeners setup complete');
}

function detailClick() {
  alert('Open detailed view (demo)');
}

function handleZoneCardClick(e) {
  e.preventDefault();
  e.stopPropagation();
  
  const card = e.currentTarget;
  const zoneId = card.getAttribute('data-zone-id');
  console.log('Card clicked with zoneId:', zoneId);
  
  const zone = state.zones.find(z => z.id === zoneId);
  console.log('Zone found:', zone);
  
  if (zone) {
    const team = state.teams.find(t => t.status === 'Available');
    console.log('Team found:', team);
    
    if (team) {
      showConnectingPage(team, zone);
      // Auto dispatch after showing page
      setTimeout(() => {
        dispatchTeamWithConnection(team.id, zone.id);
      }, 500);
    } else {
      alert('No available teams to dispatch!');
    }
  }
}

// fetch initial data
async function loadState() {
  try {
    const res = await fetch(`${apiRoot}/state`);
    const data = await res.json();
    state.zones = data.zones;
    state.teams = data.teams;
    state.resources = data.resources;
    state.sos = data.sos;
  } catch (e) {
    console.error('Failed to load state', e);
  }
}

function applyUpdate(partial) {
  if (partial.zones) state.zones = partial.zones;
  if (partial.teams) state.teams = partial.teams;
  if (partial.resources) state.resources = partial.resources;
  if (partial.sos) state.sos = partial.sos;
}

// RENDERING
function renderAll() {
  renderAlerts();
  renderMapMarkers();
  renderZonePanel(state.zones[0]); // default select first
  renderTeams();
  renderResources();
  renderSOS();
}

function renderAlerts() {
  const t = new Date();
  document.getElementById('alert-flood-time').textContent = t.toLocaleTimeString();
  document.getElementById('alert-eq-time').textContent = t.toLocaleTimeString();
  document.getElementById('alert-fire-time').textContent = t.toLocaleTimeString();
}

function renderMapMarkers() {
  const container = document.getElementById('markers');
  container.innerHTML = '';
  state.zones.forEach(z => {
    const btn = document.createElement('button');
    btn.className = 'absolute transform -translate-x-1/2 -translate-y-1/2 marker-shadow';
    btn.style.left = `${z.x}%`;
    btn.style.top = `${z.y}%`;
    btn.style.zIndex = 30;
    btn.setAttribute('aria-label', `${z.type} marker at ${z.name}`);

    const circle = document.createElement('div');
    circle.className = 'w-10 h-10 rounded-full flex items-center justify-center font-bold zone-blink';
    circle.textContent = '';
    if (z.color === 'red') circle.classList.add('bg-red-400', 'text-black');
    else if (z.color === 'yellow') circle.classList.add('bg-yellow-400', 'text-black');
    else circle.classList.add('bg-green-400', 'text-black');

    btn.appendChild(circle);
    btn.onclick = () => renderZonePanel(z);
    container.appendChild(btn);
  });
}

function renderZonePanel(zone) {
  if (!zone) return;
  document.getElementById('zone-name').textContent = zone.name;
  document.getElementById('zone-type').textContent = zone.type;
  document.getElementById('zone-people').textContent = zone.peopleAffected;
  document.getElementById('zone-risk').textContent = `${zone.riskLevel}/10`;
  document.getElementById('zone-updated').textContent = zone.lastUpdated;
  // set a global selected for dispatch
  window.selectedZone = zone;
}

function renderTeams() {
  const list = document.getElementById('teams-list');
  list.innerHTML = '';
  let available = 0;
  state.teams.forEach(team => {
    const li = document.createElement('li');
    li.className = 'flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 p-2 bg-slate-800/50 rounded';

    const left = document.createElement('div');
    left.className = 'flex items-center gap-2 sm:gap-3 min-w-0 flex-1';
    left.innerHTML = `<div class="w-8 h-8 sm:w-10 sm:h-10 rounded-md bg-slate-700 flex items-center justify-center flex-shrink-0">
                        <svg class="w-4 h-4 sm:w-5 sm:h-5 text-slate-200" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 2v6"/><path d="M5 10h14v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V10z"/></svg>
                      </div>
                      <div class="min-w-0 flex-1">
                        <div class="text-xs sm:text-sm font-medium truncate">${team.name}</div>
                        <div class="text-xs text-slate-400 truncate">Team ID: ${team.id}</div>
                      </div>`;

    const right = document.createElement('div');
    right.className = 'flex items-center gap-2 w-full sm:w-auto flex-shrink-0';
    const badge = document.createElement('span');
    badge.className = `px-2 py-1 rounded text-xs font-semibold whitespace-nowrap flex-1 sm:flex-none text-center sm:text-left ${team.status === 'Available' ? 'bg-emerald-500 text-black' : team.status === 'On Mission' ? 'bg-rose-600 text-white' : 'bg-yellow-500 text-black'}`;
    badge.textContent = team.status;
    right.appendChild(badge);

    const btn = document.createElement('button');
    btn.textContent = 'Dispatch';
    btn.className = `px-2 py-1 rounded text-xs flex-1 sm:flex-none ${team.status === 'Available' ? 'bg-indigo-600 hover:bg-indigo-500 text-white' : 'bg-slate-700 text-slate-400 cursor-not-allowed'}`;
    btn.disabled = team.status !== 'Available';
    btn.onclick = () => dispatchTeam(team.id);
    right.appendChild(btn);

    li.appendChild(left);
    li.appendChild(right);
    list.appendChild(li);

    if (team.status === 'Available') available++;
  });
  document.getElementById('teams-available').textContent = `${available} Available`;
}

function renderResources() {
  const r = state.resources || {};
  setRes('ambulances', r.ambulances);
  setRes('kits', r.medicalKits);
  setRes('food', r.foodSupplies);
  setRes('shelters', r.shelters);
}

function setRes(key, obj = { total: 0, used: 0 }) {
  const total = obj.total || 0, used = obj.used || 0;
  const pct = total === 0 ? 0 : Math.round((used / total) * 100);
  document.getElementById(`res-${key === 'kits' ? 'kits' : (key==='ambulances' ? 'ambulances' : key==='food' ? 'food' : 'shelters')}`).textContent = `${used}/${total}`;
  document.getElementById(`bar-${key === 'kits' ? 'kits' : (key==='ambulances' ? 'ambulances' : key==='food' ? 'food' : 'shelters')}`).style.width = `${Math.min(100,pct)}%`;
  // color shift
  const el = document.getElementById(`bar-${key === 'kits' ? 'kits' : (key==='ambulances' ? 'ambulances' : key==='food' ? 'food' : 'shelters')}`);
  if (pct > 75) { el.classList.remove('bg-emerald-500'); el.classList.add('bg-rose-500'); }
  else if (pct > 45) { el.classList.remove('bg-emerald-500'); el.classList.add('bg-amber-400'); }
  else { el.classList.remove('bg-rose-500','bg-amber-400'); el.classList.add('bg-emerald-500'); }
}

function renderSOS() {
  const container = document.getElementById('sos-list');
  container.innerHTML = '';
  (state.sos || []).forEach(s => {
    const d = document.createElement('div');
    d.className = 'flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 bg-slate-800/50 p-2 sm:p-3 rounded text-xs sm:text-sm';
    d.innerHTML = `<div>
                    <div class="font-medium">${s.victim}</div>
                    <div class="text-xs text-slate-400 truncate">${s.location}</div>
                   </div>
                   <div class="text-right w-full sm:w-auto">
                     <div class="text-xs font-semibold ${s.status==='Pending' ? 'text-amber-400' : s.status==='Responding' ? 'text-emerald-400' : 'text-sky-300'}">${s.status}</div>
                     <div class="mt-2 flex gap-1 text-xs">
                       <button class="flex-1 sm:flex-none px-1.5 sm:px-2 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white">Mark Rescued</button>
                       <button class="flex-1 sm:flex-none px-1.5 sm:px-2 py-1 rounded bg-slate-700 hover:bg-slate-600">Details</button>
                     </div>
                   </div>`;
    container.appendChild(d);
  });
  document.getElementById('sos-count').textContent = `${(state.sos||[]).length} active`;
}

// ACTIONS
async function dispatchTeam(teamId, zoneId) {
  const zone = zoneId ? state.zones.find(z => z.id === zoneId) : window.selectedZone;
  if (!zone) { alert('Select a zone on map first'); return; }
  
  const team = state.teams.find(t => t.id === teamId);
  if (!team) { alert('Team not found'); return; }
  
  try {
    const res = await fetch(`${apiRoot}/dispatch`, {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({ teamId, zoneId: zone.id })
    });
    const data = await res.json();
    if (data.ok) {
      console.log('Dispatch requested');
    }
  } catch (e) {
    console.error(e);
  }
}

// Dispatch with connection page
async function dispatchTeamWithConnection(teamId, zoneId) {
  const zone = state.zones.find(z => z.id === zoneId);
  const team = state.teams.find(t => t.id === teamId);
  
  if (!zone || !team) return;
  
  try {
    const res = await fetch(`${apiRoot}/dispatch`, {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({ teamId, zoneId: zone.id })
    });
    const data = await res.json();
    if (data.ok) {
      updateConnectingStatus('success', team, zone);
    } else {
      updateConnectingStatus('error', team, zone);
    }
  } catch (e) {
    console.error(e);
    updateConnectingStatus('error', team, zone);
  }
}

function autoAllocate() {
  // pick first available team
  const team = state.teams.find(t => t.status === 'Available');
  if (!team) { alert('No available teams'); return; }
  dispatchTeam(team.id);
}

// CONNECTING PAGE
function showConnectingPage(team, zone) {
  console.log('showConnectingPage called with team:', team.name, 'zone:', zone.name);
  
  const overlay = document.createElement('div');
  overlay.id = 'connecting-overlay';
  overlay.className = 'fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 backdrop-blur-sm';
  
  overlay.innerHTML = `
    <!-- Header -->
    <div class="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 rounded-2xl shadow-2xl max-w-md w-full border border-slate-700 overflow-hidden">
      <div class="bg-gradient-to-r from-emerald-500 to-emerald-600 p-6 text-center">
        <h2 class="text-2xl font-bold text-white">Dispatching Team</h2>
        <p class="text-emerald-100 mt-1 text-sm">Establishing connection...</p>
      </div>
      
      <!-- Content -->
      <div class="p-8 space-y-6">
        
        <!-- Team Info -->
        <div class="bg-slate-800/50 rounded-xl p-4 border border-slate-700">
          <div class="flex items-center gap-3">
            <div class="w-12 h-12 rounded-lg bg-emerald-600 flex items-center justify-center text-xl">🚑</div>
            <div>
              <div class="text-sm text-slate-400">Rescue Team</div>
              <div class="font-bold text-white">${team.name}</div>
            </div>
          </div>
        </div>
        
        <!-- Zone Info -->
        <div class="bg-slate-800/50 rounded-xl p-4 border border-slate-700">
          <div class="flex items-center gap-3">
            <div class="w-12 h-12 rounded-lg bg-red-600 flex items-center justify-center text-xl">📍</div>
            <div>
              <div class="text-sm text-slate-400">Destination</div>
              <div class="font-bold text-white">${zone.name}</div>
            </div>
          </div>
        </div>
        
        <!-- Status -->
        <div id="connecting-status" class="space-y-3">
          <div class="flex items-center gap-3 p-3 bg-slate-900/50 rounded-lg">
            <div class="w-3 h-3 rounded-full bg-yellow-400 animate-pulse"></div>
            <span class="text-sm text-slate-300">Locating team position...</span>
          </div>
          <div class="flex items-center gap-3 p-3 bg-slate-900/50 rounded-lg opacity-50">
            <div class="w-3 h-3 rounded-full bg-slate-600"></div>
            <span class="text-sm text-slate-500">Calculating route...</span>
          </div>
          <div class="flex items-center gap-3 p-3 bg-slate-900/50 rounded-lg opacity-50">
            <div class="w-3 h-3 rounded-full bg-slate-600"></div>
            <span class="text-sm text-slate-500">Sending dispatch orders...</span>
          </div>
        </div>
        
        <!-- Progress Bar -->
        <div class="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
          <div id="progress-bar" class="h-full bg-gradient-to-r from-emerald-400 to-emerald-600 rounded-full" style="width: 33%; animation: pulse 1.5s infinite;"></div>
        </div>
        
        <!-- Live Data -->
        <div class="bg-slate-900/80 rounded-lg p-3 border border-slate-700 font-mono text-xs text-slate-400">
          <div class="space-y-1">
            <div><span class="text-emerald-400">[INFO]</span> Initializing dispatch protocol</div>
            <div><span class="text-emerald-400">[INFO]</span> Team ${team.id} status: ACTIVE</div>
            <div><span class="text-emerald-400">[INFO]</span> Zone ${zone.id} conditions: CRITICAL</div>
            <div id="live-log" class="text-emerald-400">[CONNECTING...]</div>
          </div>
        </div>
        
      </div>
    </div>
  `;
  
  document.body.appendChild(overlay);
  console.log('Overlay added to body');
  
  // Simulate connection steps
  setTimeout(() => {
    if (document.getElementById('connecting-overlay')) {
      console.log('Step 1: Connecting route');
      updateConnectingStatus('connecting-route', team, zone);
    }
  }, 1500);
  
  setTimeout(() => {
    if (document.getElementById('connecting-overlay')) {
      console.log('Step 2: Sending orders');
      updateConnectingStatus('sending-orders', team, zone);
    }
  }, 3000);
}

function updateConnectingStatus(status, team, zone) {
  const overlay = document.getElementById('connecting-overlay');
  if (!overlay) return;
  
  const statusDiv = document.getElementById('connecting-status');
  const progressBar = document.getElementById('progress-bar');
  const liveLog = document.getElementById('live-log');
  
  if (status === 'connecting-route') {
    // Second step
    statusDiv.innerHTML = `
      <div class="flex items-center gap-3 p-3 bg-slate-900/50 rounded-lg">
        <svg class="w-4 h-4 text-emerald-400 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <circle cx="12" cy="12" r="10" stroke-width="2" opacity="0.25"/>
          <path d="M12 2a10 10 0 0 1 10 10" stroke-width="2"/>
        </svg>
        <span class="text-sm text-slate-300">Locating team position...</span>
      </div>
      <div class="flex items-center gap-3 p-3 bg-slate-900/50 rounded-lg">
        <div class="w-3 h-3 rounded-full bg-yellow-400 animate-pulse"></div>
        <span class="text-sm text-slate-300">Calculating route...</span>
      </div>
      <div class="flex items-center gap-3 p-3 bg-slate-900/50 rounded-lg opacity-50">
        <div class="w-3 h-3 rounded-full bg-slate-600"></div>
        <span class="text-sm text-slate-500">Sending dispatch orders...</span>
      </div>
    `;
    progressBar.style.width = '66%';
    liveLog.textContent = '[CONNECTING...] Route optimization in progress';
  } else if (status === 'sending-orders') {
    // Third step
    statusDiv.innerHTML = `
      <div class="flex items-center gap-3 p-3 bg-slate-900/50 rounded-lg">
        <svg class="w-4 h-4 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
        <span class="text-sm text-emerald-300">Locating team position...</span>
      </div>
      <div class="flex items-center gap-3 p-3 bg-slate-900/50 rounded-lg">
        <svg class="w-4 h-4 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
        <span class="text-sm text-emerald-300">Calculating route...</span>
      </div>
      <div class="flex items-center gap-3 p-3 bg-slate-900/50 rounded-lg">
        <div class="w-3 h-3 rounded-full bg-yellow-400 animate-pulse"></div>
        <span class="text-sm text-slate-300">Sending dispatch orders...</span>
      </div>
    `;
    progressBar.style.width = '99%';
    liveLog.textContent = '[CONNECTING...] Transmitting dispatch orders';
    
    // Final success
    setTimeout(() => {
      updateConnectingStatus('success', team, zone);
    }, 2000);
  } else if (status === 'success') {
    // Success page
    const successOverlay = document.createElement('div');
    successOverlay.className = 'fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 backdrop-blur-sm';
    
    const successContainer = document.createElement('div');
    successContainer.className = 'bg-gradient-to-br from-emerald-900 via-emerald-800 to-slate-900 rounded-2xl shadow-2xl max-w-md w-full border border-emerald-700 overflow-hidden';
    
    successContainer.innerHTML = `
      <!-- Header -->
      <div class="bg-gradient-to-r from-emerald-500 to-emerald-600 p-6 text-center">
        <svg class="w-16 h-16 text-white mx-auto mb-3 animate-bounce" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
        <h2 class="text-2xl font-bold text-white">Mission Dispatched!</h2>
        <p class="text-emerald-100 mt-1">Team en route to zone</p>
      </div>
      
      <!-- Content -->
      <div class="p-8 space-y-6">
        
        <!-- Success Stats -->
        <div class="space-y-3">
          <div class="flex items-center justify-between p-3 bg-emerald-900/30 rounded-lg border border-emerald-700">
            <span class="text-slate-300">Team Status</span>
            <span class="text-emerald-400 font-bold">ON MISSION</span>
          </div>
          <div class="flex items-center justify-between p-3 bg-emerald-900/30 rounded-lg border border-emerald-700">
            <span class="text-slate-300">ETA to Zone</span>
            <span class="text-emerald-400 font-bold">8 minutes</span>
          </div>
          <div class="flex items-center justify-between p-3 bg-emerald-900/30 rounded-lg border border-emerald-700">
            <span class="text-slate-300">Route Distance</span>
            <span class="text-emerald-400 font-bold">12.5 km</span>
          </div>
        </div>
        
        <!-- Team & Zone Summary -->
        <div class="grid grid-cols-2 gap-3">
          <div class="bg-slate-800/50 rounded-lg p-3 text-center border border-slate-700">
            <div class="text-2xl mb-1">🚑</div>
            <div class="text-xs text-slate-400">Team</div>
            <div class="text-sm font-bold text-white truncate">${team.name}</div>
          </div>
          <div class="bg-slate-800/50 rounded-lg p-3 text-center border border-slate-700">
            <div class="text-2xl mb-1">📍</div>
            <div class="text-xs text-slate-400">Destination</div>
            <div class="text-sm font-bold text-white truncate">${zone.name}</div>
          </div>
        </div>
        
        <!-- Real-time Updates -->
        <div class="bg-emerald-900/20 rounded-lg p-4 border border-emerald-700/50">
          <div class="text-xs text-emerald-400 font-mono space-y-1">
            <div>✓ GPS Location Acquired</div>
            <div>✓ Route Optimized</div>
            <div>✓ Dispatch Confirmed</div>
            <div>✓ Communicating with HQ</div>
          </div>
        </div>
        
        <!-- Buttons -->
        <div class="space-y-2">
          <button id="track-team" class="w-full px-4 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg transition">
            📍 Track Team Live
          </button>
          <button id="close-success" class="w-full px-4 py-3 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-lg transition">
            Return to Dashboard
          </button>
        </div>
        
      </div>
    `;
    
    successOverlay.appendChild(successContainer);
    
    // Remove old overlay and add new one
    overlay.remove();
    document.body.appendChild(successOverlay);
    
    // Button handlers
    document.getElementById('track-team').addEventListener('click', () => {
      alert(`🚑 Tracking ${team.name}\n\nCurrent Location: 2.5 km away\nETA: 7 minutes 45 seconds\nSpeed: 45 km/h`);
    });
    
    document.getElementById('close-success').addEventListener('click', () => {
      successOverlay.remove();
    });
    
  } else if (status === 'error') {
    // Error page
    statusDiv.innerHTML = `
      <div class="flex items-center gap-3 p-3 bg-red-900/30 rounded-lg border border-red-700">
        <svg class="w-4 h-4 text-red-400" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/>
        </svg>
        <span class="text-sm text-red-300">Connection failed</span>
      </div>
    `;
    progressBar.style.width = '100%';
    progressBar.classList.remove('bg-gradient-to-r', 'from-emerald-400', 'to-emerald-600');
    progressBar.classList.add('bg-red-600');
  }
}

// ZONE DETAIL PAGE
function openZoneDetailPage(zone) {
  const overlay = document.createElement('div');
  overlay.className = 'fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4';
  
  const card = document.createElement('div');
  card.className = 'bg-slate-900 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-slate-700';
  
  const getTypeColor = (type) => {
    if (type === 'Flood') return 'from-cyan-500 to-blue-600';
    if (type === 'Earthquake') return 'from-rose-500 to-red-600';
    return 'from-amber-500 to-orange-600';
  };
  
  const getSeverityColor = (severity) => {
    if (severity === 'Critical') return 'bg-red-600';
    if (severity === 'High') return 'bg-red-500';
    if (severity === 'Medium') return 'bg-amber-500';
    return 'bg-yellow-500';
  };
  
  card.innerHTML = `
    <!-- Header -->
    <div class="bg-gradient-to-r ${getTypeColor(zone.type)} p-6 flex items-start justify-between">
      <div>
        <h1 class="text-4xl font-bold text-white">${zone.name}</h1>
        <p class="text-white/80 mt-2">${zone.type} - ${zone.severity} Severity</p>
      </div>
      <button id="close-zone-detail" class="px-4 py-2 bg-white/20 hover:bg-white/30 text-white rounded-lg font-semibold transition">✕</button>
    </div>
    
    <!-- Content -->
    <div class="p-6 space-y-6">
      
      <!-- Key Metrics -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div class="bg-slate-800/50 rounded-xl p-4 border border-slate-700">
          <div class="text-slate-400 text-sm font-medium">People Affected</div>
          <div class="text-4xl font-bold text-red-400 mt-2">${zone.peopleAffected}</div>
          <div class="text-xs text-slate-500 mt-1">Immediate evacuation needed</div>
        </div>
        
        <div class="bg-slate-800/50 rounded-xl p-4 border border-slate-700">
          <div class="text-slate-400 text-sm font-medium">Risk Level</div>
          <div class="mt-2">
            <div class="flex items-end gap-2">
              <div class="text-4xl font-bold text-red-400">${zone.riskLevel}</div>
              <div class="text-slate-400 mb-1">/10</div>
            </div>
            <div class="w-full h-2 bg-slate-700 rounded-full mt-3 overflow-hidden">
              <div class="h-full bg-gradient-to-r from-yellow-400 to-red-600" style="width:${(zone.riskLevel/10)*100}%"></div>
            </div>
          </div>
        </div>
        
        <div class="bg-slate-800/50 rounded-xl p-4 border border-slate-700">
          <div class="text-slate-400 text-sm font-medium">Severity Level</div>
          <div class="mt-2">
            <span class="${getSeverityColor(zone.severity)} px-4 py-2 rounded-lg text-white font-bold text-lg inline-block">${zone.severity}</span>
          </div>
        </div>
      </div>
      
      <!-- Location Map -->
      <div class="bg-slate-800/50 rounded-xl p-4 border border-slate-700">
        <h3 class="text-lg font-semibold text-white mb-3">Location on Map</h3>
        <div class="relative h-64 bg-gradient-to-br from-slate-700 to-slate-800 rounded-lg overflow-hidden border border-slate-700">
          <!-- Mini map background -->
          <div class="absolute inset-0 opacity-20 bg-[url('https://images.unsplash.com/photo-1524661135-423995f22d0b?q=80&w=1600&auto=format&fit=crop&ixlib=rb-4.0.3')] bg-cover"></div>
          <!-- Marker -->
          <div class="absolute transform -translate-x-1/2 -translate-y-1/2 zone-blink" style="left:${zone.x}%; top:${zone.y}%">
            <div class="w-12 h-12 rounded-full flex items-center justify-center font-bold shadow-lg ${zone.color === 'red' ? 'bg-red-400 text-black' : zone.color === 'yellow' ? 'bg-yellow-400 text-black' : 'bg-green-400 text-black'}">📍</div>
          </div>
        </div>
        <p class="text-slate-400 text-sm mt-3">Coordinates: ${zone.x}%, ${zone.y}%</p>
      </div>
      
      <!-- Status & Timeline -->
      <div class="bg-slate-800/50 rounded-xl p-4 border border-slate-700">
        <h3 class="text-lg font-semibold text-white mb-4">Status & Timeline</h3>
        <div class="space-y-3">
          <div class="flex items-center justify-between p-3 bg-slate-900/50 rounded-lg">
            <span class="text-slate-300">Zone Status</span>
            <span class="bg-red-500/20 text-red-400 px-3 py-1 rounded-full text-sm font-semibold">Active Emergency</span>
          </div>
          <div class="flex items-center justify-between p-3 bg-slate-900/50 rounded-lg">
            <span class="text-slate-300">Last Updated</span>
            <span class="text-slate-400 font-mono">${zone.lastUpdated}</span>
          </div>
          <div class="flex items-center justify-between p-3 bg-slate-900/50 rounded-lg">
            <span class="text-slate-300">Emergency Type</span>
            <span class="font-semibold text-white">${zone.type}</span>
          </div>
        </div>
      </div>
      
      <!-- Description -->
      <div class="bg-slate-800/50 rounded-xl p-4 border border-slate-700">
        <h3 class="text-lg font-semibold text-white mb-3">Situation Report</h3>
        <p class="text-slate-300 leading-relaxed">
          ${zone.type} emergency reported in ${zone.name}. Current situation has affected approximately ${zone.peopleAffected} people. 
          Risk level is at ${zone.riskLevel}/10 indicating ${zone.severity.toLowerCase()} severity. Emergency response teams have been notified. 
          Immediate action required for evacuation and emergency services deployment.
        </p>
      </div>
      
      <!-- Actions -->
      <div class="bg-slate-800/50 rounded-xl p-4 border border-slate-700">
        <h3 class="text-lg font-semibold text-white mb-3">Emergency Actions</h3>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <button id="dispatch-to-zone" class="px-4 py-3 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white font-bold rounded-lg transition shadow-lg">
            🚑 Dispatch Rescue Team
          </button>
          <button id="alert-residents" class="px-4 py-3 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white font-bold rounded-lg transition shadow-lg">
            📢 Alert Residents
          </button>
          <button id="request-resources" class="px-4 py-3 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white font-bold rounded-lg transition shadow-lg">
            📦 Request Resources
          </button>
          <button id="view-analytics" class="px-4 py-3 bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 text-white font-bold rounded-lg transition shadow-lg">
            📊 View Analytics
          </button>
        </div>
      </div>
      
    </div>
  `;
  
  document.body.appendChild(overlay);
  
  // Close handlers
  document.getElementById('close-zone-detail').addEventListener('click', () => overlay.remove());
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) overlay.remove();
  });
  
  // Action button handlers
  document.getElementById('dispatch-to-zone').addEventListener('click', () => {
    const team = state.teams.find(t => t.status === 'Available');
    if (team) {
      dispatchTeam(team.id, zone.id);
      alert(`Dispatching ${team.name} to ${zone.name}!`);
    } else {
      alert('No available teams! Request resources instead.');
    }
  });
  
  document.getElementById('alert-residents').addEventListener('click', () => {
    alert(`🚨 Emergency Alert Broadcast to ${zone.name}\n\nResidents have been notified to evacuate immediately!`);
  });
  
  document.getElementById('request-resources').addEventListener('click', () => {
    alert(`📦 Resource Request Submitted for ${zone.name}\n\nMedical teams, supplies, and shelter have been requested.`);
  });
  
  document.getElementById('view-analytics').addEventListener('click', () => {
    alert(`📊 Analytics for ${zone.name}\n\nRisk Trend: Increasing\nResponse Time: 8 minutes\nCoverage: 75%`);
  });
  
  // Keyboard close
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.getElementById('close-zone-detail')) {
      overlay.remove();
    }
  });
}


function openFullScreenMap() {
  const mapRoot = document.getElementById('map-root');
  const fullScreenDiv = document.createElement('div');
  fullScreenDiv.id = 'fullscreen-map-overlay';
  fullScreenDiv.className = 'fixed inset-0 z-50 bg-slate-900 flex flex-col';
  
  fullScreenDiv.innerHTML = `
    <!-- Header -->
    <div class="flex items-center justify-between p-4 bg-gradient-to-r from-slate-800 to-slate-900 border-b border-slate-700 shadow-lg">
      <div class="flex items-center gap-3">
        <svg class="w-8 h-8 text-blue-400" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-1-13h2v6h-2z"/>
        </svg>
        <div>
          <h2 class="text-2xl font-bold text-white">Full-Screen Operational Map</h2>
          <p class="text-sm text-slate-400">Real-time disaster monitoring and response</p>
        </div>
      </div>
      <button id="close-fullscreen" class="px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg font-semibold transition">✕ Close</button>
    </div>
    
    <!-- Map Container -->
    <div id="fullscreen-map-content" class="flex-1 relative overflow-hidden">
      <!-- Map background with grid -->
      <div class="absolute inset-0 bg-gradient-to-br from-slate-800 to-slate-900">
        <svg class="absolute inset-0 w-full h-full opacity-20" preserveAspectRatio="none">
          <defs>
            <pattern id="grid" width="100" height="100" patternUnits="userSpaceOnUse">
              <path d="M 100 0 L 0 0 0 100" fill="none" stroke="white" stroke-width="0.5"/>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)"/>
        </svg>
        <div class="absolute inset-0 opacity-10 bg-[url('https://images.unsplash.com/photo-1524661135-423995f22d0b?q=80&w=1600')] bg-cover"></div>
      </div>
      
      <!-- Markers container -->
      <div id="fullscreen-markers" class="absolute inset-0 z-10"></div>
      
      <!-- Map controls panel -->
      <div class="absolute left-4 bottom-4 bg-slate-800/95 rounded-xl p-4 flex flex-col gap-3 text-base border border-slate-700 shadow-xl z-20">
        <div class="flex items-center gap-2 pb-3 border-b border-slate-700">
          <svg class="w-5 h-5 text-blue-400" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"/>
          </svg>
          <span class="text-white font-bold">Map Controls</span>
        </div>
        <button id="fs-zoom-in" class="px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white font-semibold transition flex items-center gap-2">🔍+ Zoom In</button>
        <button id="fs-zoom-out" class="px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white font-semibold transition flex items-center gap-2">🔍- Zoom Out</button>
        <button id="fs-locate" class="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold transition flex items-center gap-2">📍 Locate</button>
        <button id="fs-reset" class="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold transition flex items-center gap-2">🔄 Reset</button>
      </div>
      
      <!-- Statistics panel -->
      <div class="absolute right-4 top-4 bg-slate-800/95 rounded-xl p-4 border border-slate-700 shadow-xl z-20 max-w-sm">
        <h3 class="font-bold text-white text-lg mb-3">Active Emergencies</h3>
        <div id="fs-stats" class="space-y-2 text-sm">
          <div class="flex items-center justify-between p-2 bg-slate-900/50 rounded">
            <span class="text-slate-300">Total Zones</span>
            <span class="text-red-400 font-bold text-lg">3</span>
          </div>
          <div class="flex items-center justify-between p-2 bg-slate-900/50 rounded">
            <span class="text-slate-300">People Affected</span>
            <span class="text-red-400 font-bold text-lg">${state.zones.reduce((a,b)=>a+b.peopleAffected,0)}</span>
          </div>
          <div class="flex items-center justify-between p-2 bg-slate-900/50 rounded">
            <span class="text-slate-300">Avg Risk Level</span>
            <span class="text-red-400 font-bold text-lg">${(state.zones.reduce((a,b)=>a+b.riskLevel,0)/state.zones.length).toFixed(1)}/10</span>
          </div>
        </div>
      </div>
      
      <!-- Zone info panel -->
      <div id="fs-zone-panel" class="absolute right-4 bottom-4 w-96 bg-slate-900/95 border border-slate-700 rounded-xl p-4 backdrop-blur-md max-h-96 overflow-y-auto hidden shadow-xl z-20">
        <h3 class="font-bold text-lg text-white mb-3">Zone Details</h3>
        <div id="fs-zone-content" class="space-y-3">
          <div id="fs-zone-name" class="text-slate-400">Select a zone on the map...</div>
        </div>
      </div>
    </div>
  `;
  
  document.body.appendChild(fullScreenDiv);
  
  // Populate markers
  renderFullScreenMarkers();
  
  // Close button handler
  document.getElementById('close-fullscreen').addEventListener('click', () => {
    fullScreenDiv.remove();
  });
  
  // Control buttons
  document.getElementById('fs-zoom-in').addEventListener('click', () => {
    alert('Zoom In - Map zoomed to 150%');
  });
  document.getElementById('fs-zoom-out').addEventListener('click', () => {
    alert('Zoom Out - Map zoomed to 75%');
  });
  document.getElementById('fs-locate').addEventListener('click', () => {
    alert('📍 Your location has been pinned on the map');
  });
  document.getElementById('fs-reset').addEventListener('click', () => {
    alert('🔄 Map reset to default view');
  });
  
  // Keyboard close
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.getElementById('fullscreen-map-overlay')) {
      document.getElementById('fullscreen-map-overlay').remove();
    }
  });
}

function renderFullScreenMarkers() {
  const container = document.getElementById('fullscreen-markers');
  container.innerHTML = '';
  state.zones.forEach(z => {
    const btn = document.createElement('button');
    btn.className = 'absolute transform -translate-x-1/2 -translate-y-1/2 marker-shadow cursor-pointer hover:scale-110 transition-transform';
    btn.style.left = `${z.x}%`;
    btn.style.top = `${z.y}%`;
    btn.style.zIndex = 30;
    btn.setAttribute('aria-label', `${z.type} marker at ${z.name}`);

    const circle = document.createElement('div');
    circle.className = 'w-14 h-14 rounded-full flex items-center justify-center font-bold zone-blink shadow-lg';
    circle.textContent = '';
    if (z.color === 'red') circle.classList.add('bg-red-400', 'text-black');
    else if (z.color === 'yellow') circle.classList.add('bg-yellow-400', 'text-black');
    else circle.classList.add('bg-green-400', 'text-black');

    btn.appendChild(circle);
    btn.onclick = () => showFullScreenZonePanel(z);
    container.appendChild(btn);
  });
}

function showFullScreenZonePanel(zone) {
  const panel = document.getElementById('fs-zone-panel');
  const content = document.getElementById('fs-zone-content');
  
  content.innerHTML = `
    <div class="space-y-3">
      <div>
        <div class="text-sm text-slate-400">Zone Name</div>
        <div class="text-xl font-bold text-white">${zone.name}</div>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <div class="text-sm text-slate-400">Type</div>
          <div class="font-semibold text-white">${zone.type}</div>
        </div>
        <div>
          <div class="text-sm text-slate-400">Severity</div>
          <div class="font-semibold text-white">${zone.severity}</div>
        </div>
      </div>
      <div>
        <div class="text-sm text-slate-400">People Affected</div>
        <div class="font-semibold text-lg text-red-400">${zone.peopleAffected}</div>
      </div>
      <div>
        <div class="text-sm text-slate-400">Risk Level</div>
        <div class="flex items-center gap-2">
          <div class="flex-1 h-3 bg-slate-800 rounded overflow-hidden">
            <div class="h-full bg-red-500" style="width:${(zone.riskLevel/10)*100}%"></div>
          </div>
          <div class="font-bold text-red-400">${zone.riskLevel}/10</div>
        </div>
      </div>
      <div>
        <div class="text-sm text-slate-400">Last Updated</div>
        <div class="text-sm text-slate-300">${zone.lastUpdated}</div>
      </div>
      <button class="w-full mt-4 px-4 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg">Dispatch Team to Zone</button>
    </div>
  `;
  
  panel.classList.remove('hidden');
  
  // Add dispatch handler
  panel.querySelector('button').onclick = () => {
    const team = state.teams.find(t => t.status === 'Available');
    if (team) {
      dispatchTeam(team.id, zone.id);
    } else {
      alert('No available teams!');
    }
  };
}
