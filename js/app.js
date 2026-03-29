/**
 * app.js
 * Main application entry point.
 * Wires together the graph, simulator, renderer, and UI.
 */

'use strict';

// ─── Application State ─────────────────────────────────────────────────────────
const AppState = {
  initialized: false,
  isCalculating: false,
  totalRoutesRun: 0,
};

// ─── Boot ──────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  try {
    initApp();
  } catch (err) {
    console.error('[SmartRoute] Fatal init error:', err);
    toast('error', 'Startup Error', err.message);
  }
});

function initApp() {
  // 1. Apply stored theme
  applyStoredTheme();

  // 2. Init map renderer
  const canvas = document.getElementById('traffic-map');
  if (!canvas) throw new Error('Map canvas not found');

  mapRenderer = new MapRenderer(canvas, cityGraph);
  mapRenderer.startLoop();

  // 3. Populate dropdowns
  populateDropdowns(cityGraph);

  // 4. Wire map canvas events
  canvas.addEventListener('nodeSelected', e => {
    const node = e.detail;
    renderNodeInfo(node, cityGraph);
    // Auto-set origin/dest if they're empty
    const origVal = document.getElementById('origin-select').value;
    const destVal  = document.getElementById('dest-select').value;
    if (!origVal) {
      setAsOrigin(node.id);
    } else if (!destVal) {
      setAsDest(node.id);
    }
  });

  // 5. Wire simulator events
  trafficSimulator.on('update', payload => {
    updateStatsStrip(payload);
    renderAlerts(payload.alerts);
    renderCongestionList(cityGraph);
  });

  trafficSimulator.on('alert', alert => {
    // Toast for high severity only
    if (alert.severity === 'high') {
      toast('warning', alert.title, alert.description, 6000);
    }
  });

  // 6. Wire dropdown changes to map pins
  document.getElementById('origin-select')?.addEventListener('change', e => {
    const id = parseInt(e.target.value, 10);
    if (!isNaN(id)) mapRenderer.setOrigin(id);
    else mapRenderer.setOrigin(null);
  });

  document.getElementById('dest-select')?.addEventListener('change', e => {
    const id = parseInt(e.target.value, 10);
    if (!isNaN(id)) mapRenderer.setDest(id);
    else mapRenderer.setDest(null);
  });

  // 7. Initial render passes
  renderCongestionList(cityGraph);
  renderAlerts([]);
  updateNodeCountBadge();

  // 8. Particles background
  initParticles();

  // 9. Mark ready
  AppState.initialized = true;
  console.info('[SmartRoute] App initialized successfully ✓');

  // 10. Welcome toast
  setTimeout(() => {
    toast('success', 'SmartRoute Ready', 'Select origin & destination to plan a route', 5000);
  }, 800);
}

// ─── Find Route ────────────────────────────────────────────────────────────────
async function findRoute() {
  if (AppState.isCalculating) return;

  const originId = getOriginId();
  const destId   = getDestId();

  // Validate
  if (isNaN(originId) || !document.getElementById('origin-select').value) {
    toast('error', 'Missing Origin', 'Please select a starting point');
    return;
  }
  if (isNaN(destId) || !document.getElementById('dest-select').value) {
    toast('error', 'Missing Destination', 'Please select a destination');
    return;
  }
  if (originId === destId) {
    toast('warning', 'Same Location', 'Origin and destination must be different');
    return;
  }

  AppState.isCalculating = true;

  // Button loading state
  const btn = document.getElementById('find-route-btn');
  if (btn) btn.classList.add('loading');

  // Show loading overlay with steps
  const { stepsEl } = showLoading();
  const steps = [
    'Analyzing traffic conditions...',
    'Building edge weights...',
    `Running ${getSelectedAlgorithm() === 'dijkstra' ? "Dijkstra's" : getSelectedAlgorithm() === 'astar' ? 'A*' : 'Bellman-Ford'} algorithm...`,
    'Calculating alternative routes...',
    'Rendering optimal path...',
  ];

  // Simulate async steps for UX
  for (let i = 0; i < steps.length; i++) {
    await delay(120 + Math.random() * 80);
    addLoadingStep(stepsEl, steps[i], true);
  }

  try {
    await delay(80);

    const algo      = getSelectedAlgorithm();
    const pref      = getSelectedPreference();
    const avoidCong = document.getElementById('avoid-congestion')?.checked;
    const canvasSize = mapRenderer ? mapRenderer.getCanvasSize() : { w: 1000, h: 700 };

    // If avoiding congestion & not bellman-ford, temporarily boost congested edges
    if (avoidCong) {
      cityGraph.edges.forEach(e => {
        if (e.congestion > 0.7) e._tmpBoost = e.congestion;
      });
    }

    // Run selected algorithm
    const primaryOutput = runAlgorithm(algo, cityGraph, originId, destId, pref, canvasSize);

    // Restore boosted edges
    cityGraph.edges.forEach(e => { delete e._tmpBoost; });

    if (!primaryOutput.result) {
      hideLoading();
      AppState.isCalculating = false;
      if (btn) btn.classList.remove('loading');
      toast('error', 'No Route Found', 'Cannot reach the destination from origin. The path may be blocked.');
      return;
    }

    // Also find routes with other algorithms for comparison
    const allResults = findAllRoutes(cityGraph, originId, destId, pref, canvasSize);

    // Render results
    renderRouteResults(allResults, algo);

    // Map: show primary route
    if (mapRenderer) {
      mapRenderer.setRoute(allResults[0]);
      mapRenderer.setOrigin(originId);
      mapRenderer.setDest(destId);
    }

    // Add to history
    if (allResults[0]) {
      addToHistory(allResults[0]);
      AppState.totalRoutesRun++;
    }

    hideLoading();
    AppState.isCalculating = false;
    if (btn) btn.classList.remove('loading');

    const best = allResults[0];
    toast('success', 'Route Found!',
      `${formatTime(best.timeMinutes)} · ${best.distanceKm} km · via ${best.algorithm}`
    );

  } catch (err) {
    console.error('[SmartRoute] Route calculation error:', err);
    hideLoading();
    AppState.isCalculating = false;
    if (btn) btn.classList.remove('loading');
    toast('error', 'Calculation Error', err.message);
  }
}

// ─── Particles Background ──────────────────────────────────────────────────────
function initParticles() {
  const bg = document.getElementById('particles-bg');
  if (!bg) return;

  const PARTICLE_COUNT = 28;

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const dot = document.createElement('div');

    const size   = 1.5 + Math.random() * 3;
    const x      = Math.random() * 100;
    const y      = Math.random() * 100;
    const dur    = 8 + Math.random() * 12;
    const delay2 = Math.random() * -dur;
    const colors = ['rgba(0,212,255,0.4)', 'rgba(124,58,237,0.35)', 'rgba(0,212,255,0.25)'];
    const color  = colors[Math.floor(Math.random() * colors.length)];

    dot.style.cssText = `
      position: absolute;
      width: ${size}px;
      height: ${size}px;
      left: ${x}%;
      top: ${y}%;
      background: ${color};
      border-radius: 50%;
      animation: particleFloat ${dur}s ${delay2}s ease-in-out infinite alternate;
      pointer-events: none;
    `;
    bg.appendChild(dot);
  }

  // Add keyframes dynamically
  if (!document.getElementById('particle-style')) {
    const style = document.createElement('style');
    style.id = 'particle-style';
    style.textContent = `
      @keyframes particleFloat {
        0%   { transform: translateY(0px) translateX(0px);  opacity: 0.3; }
        50%  { opacity: 0.8; }
        100% { transform: translateY(-40px) translateX(20px); opacity: 0.2; }
      }
    `;
    document.head.appendChild(style);
  }
}

// ─── Utility ───────────────────────────────────────────────────────────────────
/** Promise-based delay */
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/** Update the node/edge count badge */
function updateNodeCountBadge() {
  const badge = document.getElementById('node-count-badge');
  if (badge) {
    badge.textContent = `${cityGraph.nodes.length} Nodes · ${cityGraph.edges.length} Edges`;
  }
}

// ─── Keyboard Shortcuts ────────────────────────────────────────────────────────
document.addEventListener('keydown', e => {
  // Ctrl+Enter = Find Route
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault();
    findRoute();
  }
  // Escape = Reset
  if (e.key === 'Escape') {
    resetRoute();
  }
  // T = Toggle Theme
  if (e.key === 't' && !e.ctrlKey && !e.metaKey && !['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
    toggleTheme();
  }
  // 1/2/3 = Switch views
  if (e.key === '1') switchView('map');
  if (e.key === '2') switchView('analytics');
  if (e.key === '3') switchView('history');
});

// ─── Handle Window Resize ──────────────────────────────────────────────────────
window.addEventListener('resize', () => {
  // Analytics charts need redraw
  const analyticsView = document.getElementById('view-analytics');
  if (analyticsView && analyticsView.classList.contains('active')) {
    setTimeout(() => refreshAnalytics(trafficSimulator, cityGraph), 100);
  }
});
