/**
 * cityGraph.js
 * Defines the SmartCity road network as a weighted graph.
 * Nodes represent intersections/landmarks; edges represent roads.
 */

'use strict';

// ─── Node Definitions ─────────────────────────────────────────────────────────
const CITY_NODES = [
  // id, label, type, x%, y%  (x,y are canvas % positions, resolved at render time)
  { id: 0,  label: 'Central Hub',       type: 'hub',          x: 0.50, y: 0.50 },
  { id: 1,  label: 'North Station',     type: 'transit',      x: 0.50, y: 0.15 },
  { id: 2,  label: 'East Market',       type: 'commercial',   x: 0.82, y: 0.40 },
  { id: 3,  label: 'South Park',        type: 'residential',  x: 0.50, y: 0.82 },
  { id: 4,  label: 'West Gate',         type: 'industrial',   x: 0.18, y: 0.40 },
  { id: 5,  label: 'Airport',           type: 'transit',      x: 0.82, y: 0.12 },
  { id: 6,  label: 'Tech District',     type: 'commercial',   x: 0.72, y: 0.62 },
  { id: 7,  label: 'Old Town',          type: 'residential',  x: 0.28, y: 0.62 },
  { id: 8,  label: 'University',        type: 'educational',  x: 0.28, y: 0.28 },
  { id: 9,  label: 'Hospital',          type: 'medical',      x: 0.72, y: 0.28 },
  { id: 10, label: 'Stadium',           type: 'recreational', x: 0.18, y: 0.72 },
  { id: 11, label: 'Harbor',            type: 'industrial',   x: 0.82, y: 0.82 },
  { id: 12, label: 'Mall Complex',      type: 'commercial',   x: 0.62, y: 0.18 },
  { id: 13, label: 'Suburban North',    type: 'residential',  x: 0.35, y: 0.10 },
  { id: 14, label: 'Riverside',         type: 'residential',  x: 0.15, y: 0.52 },
  { id: 15, label: 'Industrial Zone',   type: 'industrial',   x: 0.85, y: 0.60 },
  { id: 16, label: 'Science Park',      type: 'educational',  x: 0.60, y: 0.72 },
  { id: 17, label: 'Convention Center', type: 'commercial',   x: 0.40, y: 0.38 },
  { id: 18, label: 'City Hall',         type: 'government',   x: 0.50, y: 0.35 },
  { id: 19, label: 'Bus Terminal',      type: 'transit',      x: 0.38, y: 0.62 },
  { id: 20, label: 'Suburb East',       type: 'residential',  x: 0.90, y: 0.50 },
  { id: 21, label: 'Green Valley',      type: 'residential',  x: 0.22, y: 0.88 },
  { id: 22, label: 'Financial Dist.',   type: 'commercial',   x: 0.60, y: 0.44 },
  { id: 23, label: 'Police HQ',         type: 'government',   x: 0.40, y: 0.77 },
];

// ─── Edge Definitions ─────────────────────────────────────────────────────────
// Each edge: [from, to, distance_km, speed_limit_kmh, road_type]
// road_type: 'highway' | 'arterial' | 'local'
const CITY_EDGES_RAW = [
  // Central Hub connections
  [0, 1,  8.2,  60, 'arterial'],
  [0, 2,  9.5,  70, 'arterial'],
  [0, 3,  7.8,  50, 'local'],
  [0, 4,  8.0,  60, 'arterial'],
  [0, 17, 3.2,  50, 'local'],
  [0, 18, 2.8,  50, 'local'],
  [0, 22, 4.1,  60, 'arterial'],

  // North corridor
  [1, 5,  10.5, 90, 'highway'],
  [1, 8,  6.3,  60, 'arterial'],
  [1, 12, 5.8,  70, 'arterial'],
  [1, 13, 4.2,  50, 'local'],
  [1, 18, 5.5,  60, 'arterial'],

  // East corridor
  [2, 5,  9.8,  90, 'highway'],
  [2, 6,  4.5,  60, 'arterial'],
  [2, 9,  6.2,  70, 'arterial'],
  [2, 15, 5.1,  60, 'arterial'],
  [2, 20, 3.8,  70, 'arterial'],
  [2, 22, 5.5,  60, 'arterial'],

  // South corridor
  [3, 7,  5.5,  50, 'local'],
  [3, 11, 8.0,  60, 'arterial'],
  [3, 16, 4.3,  50, 'local'],
  [3, 19, 3.9,  50, 'local'],
  [3, 21, 5.2,  40, 'local'],
  [3, 23, 3.5,  50, 'local'],

  // West corridor
  [4, 7,  6.0,  50, 'local'],
  [4, 8,  5.5,  60, 'arterial'],
  [4, 10, 5.8,  50, 'local'],
  [4, 14, 3.3,  40, 'local'],

  // Inner ring
  [8, 9,  8.5,  80, 'highway'],
  [8, 17, 4.0,  50, 'local'],
  [9, 12, 5.0,  70, 'arterial'],
  [9, 22, 4.8,  60, 'arterial'],
  [12, 5, 7.2,  90, 'highway'],
  [13, 8, 5.5,  50, 'local'],

  // Outer ring
  [6, 11, 6.3,  60, 'arterial'],
  [6, 15, 3.2,  60, 'arterial'],
  [6, 16, 4.0,  60, 'arterial'],
  [6, 22, 4.2,  60, 'arterial'],
  [7, 10, 4.5,  50, 'local'],
  [7, 19, 3.0,  40, 'local'],
  [10, 14, 4.0, 40, 'local'],
  [10, 21, 5.0, 40, 'local'],
  [11, 15, 5.0, 60, 'arterial'],
  [11, 16, 4.8, 50, 'local'],
  [14, 4,  2.5, 40, 'local'],
  [15, 20, 4.2, 70, 'arterial'],
  [16, 23, 3.5, 50, 'local'],
  [17, 18, 2.0, 40, 'local'],
  [18, 22, 3.3, 60, 'arterial'],
  [19, 23, 3.8, 40, 'local'],
  [20, 15, 4.0, 70, 'arterial'],
  [21, 23, 4.5, 40, 'local'],
  [22, 18, 3.0, 50, 'local'],
  [22, 6,  3.8, 60, 'arterial'],
];

// ─── Graph Class ──────────────────────────────────────────────────────────────
class CityGraph {
  /**
   * @param {Array} nodes - Array of node objects
   * @param {Array} edgesRaw - Array of raw edge tuples
   */
  constructor(nodes, edgesRaw) {
    this.nodes = nodes;
    this.edges = [];
    this.adjList = new Map(); // nodeId → [{to, weight, edgeIndex}]

    // Init adjacency list
    nodes.forEach(n => this.adjList.set(n.id, []));

    // Build bidirectional edges
    edgesRaw.forEach((raw, i) => {
      const [from, to, dist, speed, type] = raw;
      const edge = {
        id: i,
        from, to, dist, speed, type,
        congestion: 0.2 + Math.random() * 0.3, // initial random congestion
        incidents: [],
        isClosed: false,
      };
      this.edges.push(edge);
      this.adjList.get(from).push({ to, edgeIndex: i });
      this.adjList.get(to).push({ to: from, edgeIndex: i });
    });
  }

  /** Get node by id */
  getNode(id) {
    return this.nodes[id];
  }

  /** Get edge by index */
  getEdge(index) {
    return this.edges[index];
  }

  /** Get all edges connected to a node */
  getNeighborEdges(nodeId) {
    return (this.adjList.get(nodeId) || []).map(entry => ({
      neighbor: entry.to,
      edge: this.edges[entry.edgeIndex],
    }));
  }

  /**
   * Compute effective travel time (minutes) for an edge,
   * factoring in congestion and road type multiplier.
   * @param {Object} edge
   * @param {string} preference - 'fastest'|'shortest'|'eco'
   * @returns {number} weight in minutes
   */
  edgeWeight(edge, preference = 'fastest') {
    if (edge.isClosed) return Infinity;

    const congestionFactor = 1 + edge.congestion * 2.5; // 1x - 3.5x delay
    const effectiveSpeed  = edge.speed / congestionFactor;
    const travelTime      = (edge.dist / effectiveSpeed) * 60; // minutes

    if (preference === 'shortest') return edge.dist;
    if (preference === 'eco') {
      // Eco: penalize highways (high speed = high fuel), reward lower speeds
      const speedPenalty = edge.speed > 70 ? 1.2 : 1.0;
      return travelTime * speedPenalty * congestionFactor;
    }
    return travelTime; // fastest: minimize time
  }

  /**
   * Heuristic for A* — Euclidean distance in coordinate space.
   * We normalize by an approximate scale factor.
   * @param {number} nodeId
   * @param {number} goalId
   * @param {number} canvasW
   * @param {number} canvasH
   * @returns {number} heuristic value in minutes
   */
  heuristic(nodeId, goalId, canvasW = 1000, canvasH = 700) {
    const n = this.nodes[nodeId];
    const g = this.nodes[goalId];
    const dx = (n.x - g.x) * canvasW;
    const dy = (n.y - g.y) * canvasH;
    const pixelDist = Math.sqrt(dx * dx + dy * dy);
    // rough scale: assume 1 pixel ≈ 0.05 km, avg speed 50 km/h
    const kmDist = pixelDist * 0.05;
    return (kmDist / 50) * 60;
  }

  /**
   * Update congestion for all edges (called by traffic simulator)
   * @param {Map} congestionMap - edgeIndex → congestion (0-1)
   */
  updateCongestion(congestionMap) {
    congestionMap.forEach((value, edgeIndex) => {
      if (this.edges[edgeIndex]) {
        this.edges[edgeIndex].congestion = Math.min(1, Math.max(0, value));
      }
    });
  }

  /** Get top N most congested edges */
  getMostCongestedEdges(n = 5) {
    return [...this.edges]
      .filter(e => !e.isClosed)
      .sort((a, b) => b.congestion - a.congestion)
      .slice(0, n);
  }

  /** Get network-wide average congestion */
  getAvgCongestion() {
    const total = this.edges.reduce((sum, e) => sum + e.congestion, 0);
    return total / this.edges.length;
  }

  /** Get average speed across network */
  getAvgSpeed() {
    const totalSpeed = this.edges.reduce((sum, e) => {
      return sum + e.speed * (1 - e.congestion * 0.7);
    }, 0);
    return totalSpeed / this.edges.length;
  }

  /** Serialize node labels for dropdowns */
  getNodeOptions() {
    return this.nodes.map(n => ({
      value: n.id,
      label: `${n.label} (${n.type})`,
    }));
  }

  /** Toggle edge closed/open */
  toggleEdgeClosed(edgeIndex) {
    if (this.edges[edgeIndex]) {
      this.edges[edgeIndex].isClosed = !this.edges[edgeIndex].isClosed;
    }
  }
}

// ─── Singleton Export ──────────────────────────────────────────────────────────
const cityGraph = new CityGraph(CITY_NODES, CITY_EDGES_RAW);
