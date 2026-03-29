/**
 * trafficSimulator.js
 * Real-time traffic simulation engine.
 * Updates congestion levels, generates incidents, and dispatches events.
 */

'use strict';

// ─── Traffic Event Types ───────────────────────────────────────────────────────
const TRAFFIC_EVENTS = [
  { type: 'accident',    icon: '💥', severity: 'high',   congestionBoost: 0.45, duration: [5, 15] },
  { type: 'roadwork',   icon: '🚧', severity: 'medium', congestionBoost: 0.30, duration: [20, 60] },
  { type: 'flood',      icon: '🌊', severity: 'high',   congestionBoost: 0.50, duration: [10, 30] },
  { type: 'event',      icon: '🎉', severity: 'medium', congestionBoost: 0.25, duration: [30, 90] },
  { type: 'breakdown',  icon: '🚗', severity: 'low',    congestionBoost: 0.20, duration: [3, 10] },
  { type: 'police',     icon: '🚔', severity: 'low',    congestionBoost: 0.15, duration: [5, 20] },
  { type: 'signal',     icon: '🚦', severity: 'low',    congestionBoost: 0.10, duration: [2, 8]  },
];

// ─── Traffic Simulator Class ───────────────────────────────────────────────────
class TrafficSimulator {
  /**
   * @param {CityGraph} graph - The city graph to simulate on
   */
  constructor(graph) {
    this.graph = graph;
    this.running = true;
    this.updateIntervalMs = 2000;
    this.baseCongestion = 0.3;
    this.tickCount = 0;
    this.activeIncidents = new Map(); // edgeIndex → incident
    this.alerts = [];
    this._timerId = null;

    // Listeners
    this._listeners = {
      update: [],
      incident: [],
      alert: [],
    };

    // Time-of-day profile (hour → multiplier)
    this._timeProfile = this._buildTimeProfile();

    // Initialize with slightly random congestion
    this._randomizeCongestion();

    // Start simulation loop
    this._start();
  }

  // ── Time Profile ──────────────────────────────────────────────────────────
  _buildTimeProfile() {
    // Multiplier applied to base congestion per hour
    return [
      0.3,  // 0h  - midnight
      0.2,  // 1h
      0.15, // 2h
      0.1,  // 3h
      0.15, // 4h
      0.3,  // 5h  - early morning
      0.55, // 6h  - morning rush starts
      0.85, // 7h  - heavy rush
      1.0,  // 8h  - peak rush
      0.85, // 9h
      0.65, // 10h - mid morning
      0.6,  // 11h
      0.7,  // 12h - lunch rush
      0.65, // 13h
      0.55, // 14h
      0.6,  // 15h
      0.8,  // 16h - evening rush starts
      1.0,  // 17h - peak evening
      0.9,  // 18h - heavy evening
      0.7,  // 19h
      0.5,  // 20h
      0.45, // 21h
      0.35, // 22h
      0.3,  // 23h - late night
    ];
  }

  /** Get current time-of-day multiplier */
  _getTimeMultiplier() {
    const hour = new Date().getHours();
    return this._timeProfile[hour] ?? 0.5;
  }

  // ── Congestion Management ─────────────────────────────────────────────────
  _randomizeCongestion() {
    const map = new Map();
    this.graph.edges.forEach((edge, i) => {
      const timeMult = this._getTimeMultiplier();
      let base = this.baseCongestion * timeMult;

      // Road type bias
      if (edge.type === 'highway')  base *= 0.7;
      if (edge.type === 'local')    base *= 1.2;

      const noise = (Math.random() - 0.5) * 0.2;
      map.set(i, Math.min(1, Math.max(0, base + noise)));
    });
    this.graph.updateCongestion(map);
  }

  _tickCongestion() {
    const map = new Map();
    const timeMult = this._getTimeMultiplier();

    this.graph.edges.forEach((edge, i) => {
      let current = edge.congestion;

      // Drift toward time-based target
      const targetBase = this.baseCongestion * timeMult;
      const target = edge.type === 'highway' ? targetBase * 0.7
                   : edge.type === 'local'   ? targetBase * 1.2
                   : targetBase;

      // Smooth drift + small random noise
      const drift = (target - current) * 0.08;
      const noise = (Math.random() - 0.5) * 0.06;
      let next = current + drift + noise;

      // Apply active incidents on this edge
      if (this.activeIncidents.has(i)) {
        const inc = this.activeIncidents.get(i);
        next += inc.boost;
      }

      map.set(i, Math.min(1, Math.max(0, next)));
    });

    this.graph.updateCongestion(map);
  }

  // ── Incident Management ───────────────────────────────────────────────────
  _maybeGenerateIncident() {
    // Probability of new incident per tick: ~5%
    if (Math.random() > 0.05) return;

    const edgeCount = this.graph.edges.length;
    const edgeIndex = Math.floor(Math.random() * edgeCount);
    if (this.activeIncidents.has(edgeIndex)) return;

    const eventType = TRAFFIC_EVENTS[Math.floor(Math.random() * TRAFFIC_EVENTS.length)];
    const edge = this.graph.getEdge(edgeIndex);
    const fromNode = this.graph.getNode(edge.from);
    const toNode   = this.graph.getNode(edge.to);
    const durationMin = eventType.duration[0] + Math.random() * (eventType.duration[1] - eventType.duration[0]);

    const incident = {
      id: `inc_${Date.now()}_${edgeIndex}`,
      edgeIndex,
      type: eventType.type,
      icon: eventType.icon,
      severity: eventType.severity,
      boost: eventType.congestionBoost,
      description: `${eventType.icon} ${this._capitalise(eventType.type)} on ${fromNode.label} → ${toNode.label}`,
      segment: `${fromNode.label} → ${toNode.label}`,
      durationMs: durationMin * 60 * 1000,
      startTime: Date.now(),
      timeLabel: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    this.activeIncidents.set(edgeIndex, incident);

    // Create alert
    const alert = {
      id: incident.id,
      icon: incident.icon,
      title: `${this._capitalise(incident.type)} detected`,
      description: incident.segment,
      severity: incident.severity,
      time: incident.timeLabel,
    };
    this.alerts.unshift(alert);
    if (this.alerts.length > 10) this.alerts.pop();

    // Fire event
    this._emit('incident', incident);
    this._emit('alert', alert);
  }

  _clearExpiredIncidents() {
    const now = Date.now();
    this.activeIncidents.forEach((inc, key) => {
      if (now - inc.startTime > inc.durationMs) {
        this.activeIncidents.delete(key);
        this._emit('alert', {
          id: inc.id + '_clear',
          icon: '✅',
          title: `${this._capitalise(inc.type)} cleared`,
          description: inc.segment,
          severity: 'low',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        });
      }
    });
  }

  // ── Simulation Loop ───────────────────────────────────────────────────────
  _start() {
    if (this._timerId) clearInterval(this._timerId);
    this._timerId = setInterval(() => this._tick(), this.updateIntervalMs);
  }

  _tick() {
    if (!this.running) return;
    this.tickCount++;
    this._clearExpiredIncidents();
    this._tickCongestion();
    this._maybeGenerateIncident();
    this._emit('update', this._getUpdatePayload());
  }

  _getUpdatePayload() {
    return {
      tick: this.tickCount,
      avgCongestion: this.graph.getAvgCongestion(),
      avgSpeed: this.graph.getAvgSpeed(),
      activeIncidents: this.activeIncidents.size,
      alerts: this.alerts,
      topCongested: this.graph.getMostCongestedEdges(5).map(e => ({
        from: this.graph.getNode(e.from).label,
        to:   this.graph.getNode(e.to).label,
        congestion: e.congestion,
      })),
    };
  }

  // ── Public API ────────────────────────────────────────────────────────────
  /** Pause the simulation */
  pause() {
    this.running = false;
  }

  /** Resume the simulation */
  resume() {
    this.running = true;
  }

  /** Toggle pause/resume */
  toggle() {
    this.running ? this.pause() : this.resume();
    return this.running;
  }

  /** Set update interval in seconds */
  setSpeed(seconds) {
    this.updateIntervalMs = Math.max(500, seconds * 1000);
    this._start(); // Restart with new interval
  }

  /** Set base congestion level (0-100) */
  setBaseCongestion(pct) {
    this.baseCongestion = Math.min(1, Math.max(0, pct / 100));
  }

  /** Subscribe to an event */
  on(event, callback) {
    if (this._listeners[event]) {
      this._listeners[event].push(callback);
    }
  }

  /** Unsubscribe from an event */
  off(event, callback) {
    if (this._listeners[event]) {
      this._listeners[event] = this._listeners[event].filter(cb => cb !== callback);
    }
  }

  /** Get active incidents as an array */
  getIncidents() {
    return [...this.activeIncidents.values()];
  }

  /** Get current stats snapshot */
  getStats() {
    return {
      avgCongestion: this.graph.getAvgCongestion(),
      avgSpeed: this.graph.getAvgSpeed(),
      activeIncidents: this.activeIncidents.size,
      totalAlerts: this.alerts.length,
      running: this.running,
      tickCount: this.tickCount,
    };
  }

  /** Generate hourly traffic volume data for charts */
  getHourlyData() {
    return this._timeProfile.map((mult, hour) => ({
      hour,
      volume: Math.round(mult * 1000 + (Math.random() - 0.5) * 80),
      label: `${hour.toString().padStart(2, '0')}:00`,
    }));
  }

  // ── Internal Helpers ──────────────────────────────────────────────────────
  _emit(event, payload) {
    (this._listeners[event] || []).forEach(cb => {
      try { cb(payload); } catch (e) { /* silent */ }
    });
  }

  _capitalise(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  /** Destroy the simulator (cleanup) */
  destroy() {
    if (this._timerId) clearInterval(this._timerId);
    this._listeners = { update: [], incident: [], alert: [] };
  }
}

// ─── Singleton Export ──────────────────────────────────────────────────────────
const trafficSimulator = new TrafficSimulator(cityGraph);
