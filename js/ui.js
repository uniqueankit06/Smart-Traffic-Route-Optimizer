/**
 * ui.js
 * UI management: views, panels, toasts, dropdowns, route results rendering.
 */

'use strict';

// ─── View Switching ────────────────────────────────────────────────────────────
function switchView(view) {
  // Hide all views
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));

  // Show target view
  const target = document.getElementById(`view-${view}`);
  if (target) target.classList.add('active');

  // Update nav buttons
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.remove('active');
    btn.setAttribute('aria-pressed', 'false');
  });
  const activeBtn = document.getElementById(`nav-${view}`);
  if (activeBtn) {
    activeBtn.classList.add('active');
    activeBtn.setAttribute('aria-pressed', 'true');
  }

  // Refresh analytics charts when switching to that view
  if (view === 'analytics') {
    setTimeout(() => refreshAnalytics(trafficSimulator, cityGraph), 50);
    updateKPIs();
  }
}

// ─── Theme Toggle ──────────────────────────────────────────────────────────────
function toggleTheme() {
  const html = document.documentElement;
  const current = html.getAttribute('data-theme');
  const next = current === 'light' ? 'dark' : 'light';
  html.setAttribute('data-theme', next);
  document.getElementById('theme-icon').textContent = next === 'light' ? '☀️' : '🌙';
  localStorage.setItem('smartroute-theme', next);
}

function applyStoredTheme() {
  const stored = localStorage.getItem('smartroute-theme');
  if (stored) {
    document.documentElement.setAttribute('data-theme', stored);
    document.getElementById('theme-icon').textContent = stored === 'light' ? '☀️' : '🌙';
  }
}

// ─── Algorithm Selection ───────────────────────────────────────────────────────
let _selectedAlgorithm = 'dijkstra';
let _selectedPreference = 'fastest';

function selectAlgorithm(algo) {
  _selectedAlgorithm = algo;
  document.querySelectorAll('.algo-btn').forEach(btn => {
    btn.classList.remove('active');
    btn.setAttribute('aria-checked', 'false');
  });
  const btn = document.getElementById(`algo-${algo}`);
  if (btn) { btn.classList.add('active'); btn.setAttribute('aria-checked', 'true'); }
}

function selectPreference(pref) {
  _selectedPreference = pref;
  document.querySelectorAll('.pref-btn').forEach(btn => {
    btn.classList.remove('active');
    btn.setAttribute('aria-checked', 'false');
  });
  const btn = document.getElementById(`pref-${pref}`);
  if (btn) { btn.classList.add('active'); btn.setAttribute('aria-checked', 'true'); }
}

function getSelectedAlgorithm()  { return _selectedAlgorithm; }
function getSelectedPreference() { return _selectedPreference; }

// ─── Dropdowns ─────────────────────────────────────────────────────────────────
function populateDropdowns(graph) {
  const originSel = document.getElementById('origin-select');
  const destSel   = document.getElementById('dest-select');
  if (!originSel || !destSel) return;

  // Clear existing options (except placeholder)
  originSel.innerHTML = '<option value="">— Select Starting Point —</option>';
  destSel.innerHTML   = '<option value="">— Select Destination —</option>';

  const options = graph.getNodeOptions();
  options.forEach(opt => {
    const o1 = new Option(opt.label, opt.value);
    const o2 = new Option(opt.label, opt.value);
    originSel.appendChild(o1);
    destSel.appendChild(o2);
  });
}

function getOriginId()  { return parseInt(document.getElementById('origin-select')?.value ?? '', 10); }
function getDestId()    { return parseInt(document.getElementById('dest-select')?.value   ?? '', 10); }

function swapNodes() {
  const orig = document.getElementById('origin-select');
  const dest = document.getElementById('dest-select');
  if (!orig || !dest) return;
  const tmp = orig.value;
  orig.value = dest.value;
  dest.value = tmp;

  // Swap renderer pins
  if (mapRenderer) {
    const oId = parseInt(orig.value, 10);
    const dId = parseInt(dest.value, 10);
    mapRenderer.setOrigin(isNaN(oId) ? null : oId);
    mapRenderer.setDest(isNaN(dId)   ? null : dId);
  }

  toast('info', 'Swapped', 'Origin and destination swapped');
}

// ─── Loading Overlay ───────────────────────────────────────────────────────────
function showLoading(steps = []) {
  const overlay = document.getElementById('loading-overlay');
  const stepsEl = document.getElementById('loading-steps');
  if (overlay) overlay.classList.remove('hidden');
  if (stepsEl) stepsEl.innerHTML = '';
  return { overlay, stepsEl };
}

function addLoadingStep(stepsEl, text, done = false) {
  if (!stepsEl) return;
  const step = document.createElement('div');
  step.className = `loading-step ${done ? 'done' : ''}`;
  step.innerHTML = `<span>${done ? '✓' : '⟳'}</span> ${text}`;
  stepsEl.appendChild(step);
}

function hideLoading() {
  const overlay = document.getElementById('loading-overlay');
  if (overlay) overlay.classList.add('hidden');
}

// ─── Route Results Rendering ───────────────────────────────────────────────────
function renderRouteResults(results, selectedAlgo) {
  const panel   = document.getElementById('route-results-panel');
  const content = document.getElementById('route-results-content');
  if (!panel || !content) return;

  panel.classList.remove('hidden');

  if (!results || results.length === 0) {
    content.innerHTML = '<p class="empty-state">No route found. Try different endpoints.</p>';
    return;
  }

  const bestResult = results[0]; // Already sorted by time

  let html = `<div class="route-cards">`;

  results.forEach((result, i) => {
    const isBest = i === 0;
    const congStatus = getCongestionStatus(result.maxCongestion);

    // Build path display (truncate if long)
    const pathNodes = result.nodeLabels;
    const maxShow = 4;
    let pathHtml = '';
    if (pathNodes.length <= maxShow + 1) {
      pathHtml = pathNodes.map((n, idx) => {
        const isEnd = idx === pathNodes.length - 1;
        return `<span class="path-node">${n}</span>${!isEnd ? '<span class="path-arrow">→</span>' : ''}`;
      }).join('');
    } else {
      pathHtml = `
        <span class="path-node">${pathNodes[0]}</span>
        <span class="path-arrow">→</span>
        <span class="path-node" title="${pathNodes.slice(1, -1).join(' → ')}">... ${pathNodes.length - 2} stops</span>
        <span class="path-arrow">→</span>
        <span class="path-node">${pathNodes[pathNodes.length - 1]}</span>
      `;
    }

    html += `
      <div class="route-card ${isBest ? 'best' : ''}" onclick="selectRouteCard(${i})" id="route-card-${i}">
        <div class="route-label">${result.algorithm} ${isBest && results.length > 1 ? '(Best)' : ''}</div>
        <div class="route-stats">
          <div class="route-stat">
            <div class="route-stat-val">${formatTime(result.timeMinutes)}</div>
            <div class="route-stat-lbl">Travel Time</div>
          </div>
          <div class="route-stat">
            <div class="route-stat-val">${result.distanceKm} km</div>
            <div class="route-stat-lbl">Distance</div>
          </div>
          <div class="route-stat">
            <div class="route-stat-val" style="color:${congStatus.color}">${Math.round(result.maxCongestion * 100)}%</div>
            <div class="route-stat-lbl">Max Load</div>
          </div>
        </div>
        <div class="route-path">${pathHtml}</div>
        <div>
          <span class="route-algo-badge">${result.algorithm}</span>
          ${result.executionMs !== undefined ? `<span style="font-size:10px;color:var(--clr-text-faint);margin-left:8px;">${result.executionMs}ms</span>` : ''}
        </div>
      </div>
    `;
  });

  html += `</div>`;
  content.innerHTML = html;

  // Show best route on map by default
  window._routeResults = results;
  selectRouteCard(0);
}

function selectRouteCard(index) {
  // Update card styling
  document.querySelectorAll('.route-card').forEach((card, i) => {
    card.style.opacity = i === index ? '1' : '0.7';
    card.style.borderColor = i === index ? 'rgba(0,212,255,0.5)' : '';
  });

  // Update map route
  if (mapRenderer && window._routeResults && window._routeResults[index]) {
    mapRenderer.setRoute(window._routeResults[index]);
  }
}

// ─── Node Info Panel ───────────────────────────────────────────────────────────
function renderNodeInfo(node, graph) {
  const content = document.getElementById('node-info-content');
  if (!content) return;

  const neighbors = graph.getNeighborEdges(node.id);
  const avgCong   = neighbors.reduce((s, nb) => s + nb.edge.congestion, 0) / (neighbors.length || 1);
  const congStatus = getCongestionStatus(avgCong);

  content.innerHTML = `
    <div class="node-name">${node.label}</div>
    <div class="node-info-grid">
      <div class="node-info-item">
        <div class="node-info-label">Type</div>
        <div class="node-info-value" style="font-size:12px;text-transform:capitalize;">${node.type}</div>
      </div>
      <div class="node-info-item">
        <div class="node-info-label">Connections</div>
        <div class="node-info-value">${neighbors.length}</div>
      </div>
      <div class="node-info-item">
        <div class="node-info-label">Traffic Load</div>
        <div class="node-info-value" style="color:${congStatus.color}">${Math.round(avgCong * 100)}%</div>
      </div>
      <div class="node-info-item">
        <div class="node-info-label">Status</div>
        <div class="node-info-value" style="font-size:11px;color:${congStatus.color}">${congStatus.label}</div>
      </div>
    </div>
    <div style="margin-top:12px;">
      <div style="font-size:11px;color:var(--clr-text-muted);margin-bottom:4px;">Traffic Load</div>
      <div class="traffic-bar-wrap">
        <div class="traffic-bar" style="width:${Math.round(avgCong*100)}%;background:${congStatus.color};"></div>
      </div>
    </div>
    <div style="margin-top:12px;">
      <div style="font-size:11px;color:var(--clr-text-muted);margin-bottom:6px;">Connected Roads</div>
      ${neighbors.slice(0, 4).map(nb => {
        const s = getCongestionStatus(nb.edge.congestion);
        return `<div style="display:flex;justify-content:space-between;align-items:center;padding:4px 0;border-bottom:1px solid var(--clr-border);font-size:11px;">
          <span>${graph.getNode(nb.neighbor).label}</span>
          <span style="color:${s.color};font-weight:700;">${Math.round(nb.edge.congestion*100)}%</span>
        </div>`;
      }).join('')}
    </div>
    <div style="margin-top:10px;display:flex;gap:6px;">
      <button onclick="setAsOrigin(${node.id})" style="flex:1;padding:6px;background:rgba(34,197,94,0.1);border:1px solid rgba(34,197,94,0.3);border-radius:6px;color:#22c55e;font-size:11px;font-weight:600;cursor:pointer;">
        📍 Set Origin
      </button>
      <button onclick="setAsDest(${node.id})" style="flex:1;padding:6px;background:rgba(239,68,68,0.1);border:1px solid rgba(239,68,68,0.3);border-radius:6px;color:#ef4444;font-size:11px;font-weight:600;cursor:pointer;">
        🎯 Set Dest
      </button>
    </div>
  `;
}

function setAsOrigin(nodeId) {
  document.getElementById('origin-select').value = nodeId;
  if (mapRenderer) mapRenderer.setOrigin(nodeId);
  toast('success', 'Origin Set', `${cityGraph.getNode(nodeId).label} set as origin`);
}

function setAsDest(nodeId) {
  document.getElementById('dest-select').value = nodeId;
  if (mapRenderer) mapRenderer.setDest(nodeId);
  toast('success', 'Destination Set', `${cityGraph.getNode(nodeId).label} set as destination`);
}

// ─── Alerts Panel ──────────────────────────────────────────────────────────────
function renderAlerts(alerts) {
  const list  = document.getElementById('alerts-list');
  const badge = document.getElementById('alert-count');
  if (!list) return;

  const activeAlerts = alerts.slice(0, 6);

  if (badge) badge.textContent = activeAlerts.length;

  if (activeAlerts.length === 0) {
    list.innerHTML = '<p class="empty-state">No alerts currently</p>';
    return;
  }

  list.innerHTML = activeAlerts.map(alert => `
    <div class="alert-item severity-${alert.severity}">
      <div class="alert-icon">${alert.icon}</div>
      <div class="alert-content">
        <div class="alert-title">${alert.title}</div>
        <div class="alert-desc">${alert.description}</div>
        <div class="alert-time">${alert.time}</div>
      </div>
    </div>
  `).join('');
}

// ─── Congestion Rankings ───────────────────────────────────────────────────────
function renderCongestionList(graph) {
  const list = document.getElementById('congestion-list');
  if (!list) return;

  const top = graph.getMostCongestedEdges(5);
  list.innerHTML = top.map((edge, i) => {
    const from = graph.getNode(edge.from).label;
    const to   = graph.getNode(edge.to).label;
    const pct  = Math.round(edge.congestion * 100);
    const color = getCongestionStatus(edge.congestion).color;

    return `
      <div class="congestion-item">
        <div class="congestion-rank">${i + 1}</div>
        <div class="congestion-name">${from.split(' ')[0]} → ${to.split(' ')[0]}</div>
        <div class="congestion-pct" style="color:${color}">${pct}%</div>
      </div>
    `;
  }).join('');
}

// ─── Live Stats Strip ──────────────────────────────────────────────────────────
function updateStatsStrip(payload) {
  const avgSpeedEl  = document.getElementById('stat-avg-speed');
  const congEl      = document.getElementById('stat-congestion');
  const routesEl    = document.getElementById('stat-routes');
  const incidentEl  = document.getElementById('stat-incidents');

  if (avgSpeedEl)  avgSpeedEl.textContent  = `${Math.round(payload.avgSpeed)} km/h`;
  if (congEl)      congEl.textContent      = `${Math.round(payload.avgCongestion * 100)}%`;
  if (routesEl)    routesEl.textContent    = `${142 + payload.tick * 2}`;
  if (incidentEl)  incidentEl.textContent  = payload.activeIncidents;
}

// ─── KPI Cards ─────────────────────────────────────────────────────────────────
let _routeHistory = [];

function updateKPIs() {
  const totalRoutes = document.getElementById('kpi-total-routes');
  const avgTimeEl   = document.getElementById('kpi-avg-time');
  const timeSavedEl = document.getElementById('kpi-time-saved');
  const netEffEl    = document.getElementById('kpi-network-eff');

  if (totalRoutes) totalRoutes.textContent = _routeHistory.length;

  if (_routeHistory.length > 0) {
    const avgTime = _routeHistory.reduce((s, r) => s + r.timeMinutes, 0) / _routeHistory.length;
    if (avgTimeEl) avgTimeEl.textContent = formatTime(avgTime);

    const avgSaved = _routeHistory.reduce((s, r) => s + r.timeMinutes * 0.22, 0) / _routeHistory.length;
    if (timeSavedEl) timeSavedEl.textContent = formatTime(avgSaved);
  } else {
    if (avgTimeEl)   avgTimeEl.textContent   = '—';
    if (timeSavedEl) timeSavedEl.textContent = '—';
  }

  const avgCong = cityGraph.getAvgCongestion();
  const eff = Math.round((1 - avgCong) * 100);
  if (netEffEl) netEffEl.textContent = `${eff}%`;
}

// ─── History Panel ─────────────────────────────────────────────────────────────
function addToHistory(result) {
  _routeHistory.unshift({
    id: Date.now(),
    ...result,
    timestamp: new Date(),
  });
  if (_routeHistory.length > 50) _routeHistory.pop();
  renderHistory(_routeHistory);
}

function renderHistory(history) {
  const list  = document.getElementById('history-list');
  const empty = document.getElementById('empty-history');
  if (!list) return;

  if (history.length === 0) {
    if (empty) empty.style.display = 'block';
    return;
  }
  if (empty) empty.style.display = 'none';

  const items = history.map(item => {
    const congStatus = getCongestionStatus(item.maxCongestion);
    const timeStr = item.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const dateStr = item.timestamp.toLocaleDateString([], { month: 'short', day: 'numeric' });

    return `
      <div class="history-item" id="hist-${item.id}">
        <div>
          <div class="history-route">${item.nodeLabels[0]} → ${item.nodeLabels[item.nodeLabels.length - 1]}</div>
          <div class="history-meta">
            <span class="tag">⏱ ${formatTime(item.timeMinutes)}</span>
            <span class="tag">📏 ${item.distanceKm} km</span>
            <span class="tag" style="color:${congStatus.color}">● ${Math.round(item.maxCongestion * 100)}% load</span>
            <span class="tag">🔷 ${item.algorithm}</span>
            <span>${dateStr} ${timeStr}</span>
          </div>
        </div>
        <div class="history-actions">
          <button class="history-action-btn" onclick='replayRoute(${item.id})'>↻ Re-run</button>
        </div>
      </div>
    `;
  });

  list.innerHTML = items.join('');
}

function filterHistory(query) {
  const filtered = _routeHistory.filter(item => {
    const text = `${item.nodeLabels.join(' ')} ${item.algorithm}`.toLowerCase();
    return text.includes(query.toLowerCase());
  });
  renderHistory(filtered);
}

function clearHistory() {
  _routeHistory = [];
  window._routeResults = null;
  renderHistory([]);
  toast('info', 'Cleared', 'Route history cleared');
}

function replayRoute(id) {
  const item = _routeHistory.find(h => h.id === id);
  if (!item) return;

  // Set dropdowns
  const origNode = cityGraph.nodes.find(n => n.label === item.nodeLabels[0]);
  const destNode = cityGraph.nodes.find(n => n.label === item.nodeLabels[item.nodeLabels.length - 1]);
  if (origNode) document.getElementById('origin-select').value = origNode.id;
  if (destNode) document.getElementById('dest-select').value   = destNode.id;

  switchView('map');
  setTimeout(() => findRoute(), 100);
}

// ─── Simulation Controls ───────────────────────────────────────────────────────
function updateSimulationSpeed(val) {
  const label = document.getElementById('traffic-speed-label');
  if (label) label.textContent = `${val}s`;
  trafficSimulator.setSpeed(parseInt(val, 10));
}

function updateCongestionLevel(val) {
  const label = document.getElementById('congestion-level-label');
  if (label) label.textContent = `${val}%`;
  trafficSimulator.setBaseCongestion(parseInt(val, 10));
}

function toggleSimulation() {
  const running = trafficSimulator.toggle();
  const btn = document.getElementById('sim-toggle-btn');
  if (btn) {
    btn.textContent = running ? '⏸ Pause Simulation' : '▶ Resume Simulation';
    btn.classList.toggle('paused', !running);
  }
  toast(running ? 'success' : 'warning', running ? 'Resumed' : 'Paused', `Traffic simulation ${running ? 'resumed' : 'paused'}`);
}

// ─── Toast Notifications ───────────────────────────────────────────────────────
const TOAST_ICONS = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };

function toast(type, title, message, duration = 4000) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.innerHTML = `
    <div class="toast-icon">${TOAST_ICONS[type] || 'ℹ️'}</div>
    <div class="toast-content">
      <div class="toast-title">${title}</div>
      ${message ? `<div class="toast-msg">${message}</div>` : ''}
    </div>
  `;

  container.appendChild(el);

  // Auto-remove
  setTimeout(() => {
    el.classList.add('removing');
    setTimeout(() => el.remove(), 300);
  }, duration);

  // Limit to 4 toasts
  const toasts = container.querySelectorAll('.toast');
  if (toasts.length > 4) toasts[0].remove();
}

// ─── Route Reset ───────────────────────────────────────────────────────────────
function resetRoute() {
  document.getElementById('origin-select').value = '';
  document.getElementById('dest-select').value   = '';
  if (mapRenderer) { mapRenderer.clearRoute(); mapRenderer.clearPins(); }
  const panel = document.getElementById('route-results-panel');
  if (panel) panel.classList.add('hidden');
  window._routeResults = null;
  toast('info', 'Reset', 'Route cleared');
}
