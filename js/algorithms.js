/**
 * algorithms.js
 * Pathfinding algorithms for the Smart Traffic Route Optimizer.
 * Implements: Dijkstra's, A*, Bellman-Ford
 */

'use strict';

// ─── Min-Heap (Priority Queue) ─────────────────────────────────────────────────
class MinHeap {
  constructor() {
    this._heap = [];
  }

  get size() { return this._heap.length; }
  get isEmpty() { return this._heap.length === 0; }

  /** Push element {key, value} where key is the priority */
  push(node) {
    this._heap.push(node);
    this._bubbleUp(this._heap.length - 1);
  }

  /** Pop the element with minimum key */
  pop() {
    if (this.isEmpty) return null;
    const top = this._heap[0];
    const last = this._heap.pop();
    if (this._heap.length > 0) {
      this._heap[0] = last;
      this._sinkDown(0);
    }
    return top;
  }

  _bubbleUp(i) {
    while (i > 0) {
      const parent = Math.floor((i - 1) / 2);
      if (this._heap[parent].key <= this._heap[i].key) break;
      [this._heap[parent], this._heap[i]] = [this._heap[i], this._heap[parent]];
      i = parent;
    }
  }

  _sinkDown(i) {
    const n = this._heap.length;
    while (true) {
      let smallest = i;
      const l = 2 * i + 1;
      const r = 2 * i + 2;
      if (l < n && this._heap[l].key < this._heap[smallest].key) smallest = l;
      if (r < n && this._heap[r].key < this._heap[smallest].key) smallest = r;
      if (smallest === i) break;
      [this._heap[smallest], this._heap[i]] = [this._heap[i], this._heap[smallest]];
      i = smallest;
    }
  }
}

// ─── Result Builder ────────────────────────────────────────────────────────────
/**
 * Reconstruct path from prev[] array.
 * @param {Array} prev - predecessor node array
 * @param {number} start
 * @param {number} end
 * @returns {Array<number>} node ids from start to end
 */
function reconstructPath(prev, start, end) {
  const path = [];
  let curr = end;
  while (curr !== null && curr !== undefined) {
    path.unshift(curr);
    if (curr === start) break;
    curr = prev[curr];
  }
  if (path[0] !== start) return []; // no path found
  return path;
}

/**
 * Build a RouteResult from path + graph data.
 * @param {Array<number>} path
 * @param {CityGraph} graph
 * @param {string} preference
 * @param {string} algorithm
 * @returns {Object} RouteResult
 */
function buildRouteResult(path, graph, preference, algorithm) {
  if (path.length < 2) return null;

  let totalDist = 0;
  let totalTime = 0;
  let maxCongestion = 0;
  const edges = [];

  for (let i = 0; i < path.length - 1; i++) {
    const fromId = path[i];
    const toId = path[i + 1];
    const neighbors = graph.getNeighborEdges(fromId);
    const conn = neighbors.find(nb => nb.neighbor === toId);
    if (!conn) continue;

    const edge = conn.edge;
    totalDist += edge.dist;
    totalTime += graph.edgeWeight(edge, preference);
    maxCongestion = Math.max(maxCongestion, edge.congestion);
    edges.push(edge);
  }

  return {
    path,
    edges,
    algorithm,
    preference,
    distanceKm: +totalDist.toFixed(2),
    timeMinutes: +totalTime.toFixed(1),
    maxCongestion: +maxCongestion.toFixed(2),
    nodeLabels: path.map(id => graph.getNode(id).label),
    timestamp: new Date(),
  };
}

// ─── 1. Dijkstra's Algorithm ───────────────────────────────────────────────────
/**
 * Dijkstra's shortest path algorithm.
 * Time complexity: O((V + E) log V)
 *
 * @param {CityGraph} graph
 * @param {number} start
 * @param {number} end
 * @param {string} preference
 * @returns {Object} { result, visited, steps }
 */
function dijkstra(graph, start, end, preference = 'fastest') {
  const n = graph.nodes.length;
  const dist  = new Array(n).fill(Infinity);
  const prev  = new Array(n).fill(null);
  const visited = new Set();
  const steps  = []; // for visualization
  const pq = new MinHeap();

  dist[start] = 0;
  pq.push({ key: 0, value: start });

  while (!pq.isEmpty) {
    const { key: d, value: u } = pq.pop();

    if (visited.has(u)) continue;
    visited.add(u);
    steps.push({ node: u, dist: d, type: 'visit' });

    if (u === end) break;

    for (const { neighbor: v, edge } of graph.getNeighborEdges(u)) {
      if (visited.has(v) || edge.isClosed) continue;
      const w = graph.edgeWeight(edge, preference);
      const newDist = dist[u] + w;
      if (newDist < dist[v]) {
        dist[v] = newDist;
        prev[v] = u;
        pq.push({ key: newDist, value: v });
        steps.push({ node: v, dist: newDist, type: 'relax' });
      }
    }
  }

  const path = reconstructPath(prev, start, end);
  const result = path.length >= 2 ? buildRouteResult(path, graph, preference, 'Dijkstra') : null;
  return { result, visited: [...visited], steps };
}

// ─── 2. A* Algorithm ──────────────────────────────────────────────────────────
/**
 * A* pathfinding with Euclidean heuristic.
 * Time complexity: O(b^d) where b=branching factor, d=depth
 *
 * @param {CityGraph} graph
 * @param {number} start
 * @param {number} end
 * @param {string} preference
 * @param {number} canvasW
 * @param {number} canvasH
 * @returns {Object} { result, visited, steps }
 */
function aStar(graph, start, end, preference = 'fastest', canvasW = 1000, canvasH = 700) {
  const n = graph.nodes.length;
  const gScore = new Array(n).fill(Infinity);
  const fScore = new Array(n).fill(Infinity);
  const prev   = new Array(n).fill(null);
  const visited = new Set();
  const inOpen  = new Set();
  const steps   = [];
  const openSet = new MinHeap();

  gScore[start] = 0;
  fScore[start] = graph.heuristic(start, end, canvasW, canvasH);
  openSet.push({ key: fScore[start], value: start });
  inOpen.add(start);

  while (!openSet.isEmpty) {
    const { value: u } = openSet.pop();

    if (visited.has(u)) continue;
    visited.add(u);
    inOpen.delete(u);
    steps.push({ node: u, dist: gScore[u], type: 'visit' });

    if (u === end) break;

    for (const { neighbor: v, edge } of graph.getNeighborEdges(u)) {
      if (visited.has(v) || edge.isClosed) continue;
      const w = graph.edgeWeight(edge, preference);
      const tentativeG = gScore[u] + w;

      if (tentativeG < gScore[v]) {
        prev[v] = u;
        gScore[v] = tentativeG;
        fScore[v] = tentativeG + graph.heuristic(v, end, canvasW, canvasH);
        if (!inOpen.has(v)) {
          openSet.push({ key: fScore[v], value: v });
          inOpen.add(v);
          steps.push({ node: v, dist: gScore[v], type: 'relax' });
        }
      }
    }
  }

  const path = reconstructPath(prev, start, end);
  const result = path.length >= 2 ? buildRouteResult(path, graph, preference, 'A*') : null;
  return { result, visited: [...visited], steps };
}

// ─── 3. Bellman-Ford Algorithm ─────────────────────────────────────────────────
/**
 * Bellman-Ford shortest path (handles negative weights, detects negative cycles).
 * Time complexity: O(V * E)
 *
 * @param {CityGraph} graph
 * @param {number} start
 * @param {number} end
 * @param {string} preference
 * @returns {Object} { result, visited, steps, hasNegativeCycle }
 */
function bellmanFord(graph, start, end, preference = 'fastest') {
  const n = graph.nodes.length;
  const dist = new Array(n).fill(Infinity);
  const prev = new Array(n).fill(null);
  const steps = [];

  dist[start] = 0;

  // V-1 relaxation passes
  for (let pass = 0; pass < n - 1; pass++) {
    let updated = false;
    for (const edge of graph.edges) {
      if (edge.isClosed) continue;
      const w = graph.edgeWeight(edge, preference);

      // Relax in both directions (undirected graph)
      const pairs = [[edge.from, edge.to], [edge.to, edge.from]];
      for (const [u, v] of pairs) {
        if (dist[u] !== Infinity && dist[u] + w < dist[v]) {
          dist[v] = dist[u] + w;
          prev[v] = u;
          updated = true;
          steps.push({ node: v, dist: dist[v], type: 'relax' });
        }
      }
    }
    if (!updated) break; // Early exit if no updates
  }

  // Negative cycle detection
  let hasNegativeCycle = false;
  for (const edge of graph.edges) {
    if (edge.isClosed) continue;
    const w = graph.edgeWeight(edge, preference);
    const pairs = [[edge.from, edge.to], [edge.to, edge.from]];
    for (const [u, v] of pairs) {
      if (dist[u] !== Infinity && dist[u] + w < dist[v]) {
        hasNegativeCycle = true;
        break;
      }
    }
    if (hasNegativeCycle) break;
  }

  const path = reconstructPath(prev, start, end);
  const visited = path.length > 0 ? path : [];
  const result = path.length >= 2 ? buildRouteResult(path, graph, preference, 'Bellman-Ford') : null;
  return { result, visited, steps, hasNegativeCycle };
}

// ─── Algorithm Runner ──────────────────────────────────────────────────────────
/**
 * Run the selected algorithm and return timing info.
 * @param {string} algorithm - 'dijkstra'|'astar'|'bellman'
 * @param {CityGraph} graph
 * @param {number} start
 * @param {number} end
 * @param {string} preference
 * @param {Object} canvasSize - { w, h }
 * @returns {Object} { result, visited, steps, executionMs }
 */
function runAlgorithm(algorithm, graph, start, end, preference, canvasSize = { w: 1000, h: 700 }) {
  const t0 = performance.now();
  let output;

  switch (algorithm) {
    case 'astar':
      output = aStar(graph, start, end, preference, canvasSize.w, canvasSize.h);
      break;
    case 'bellman':
      output = bellmanFord(graph, start, end, preference);
      break;
    case 'dijkstra':
    default:
      output = dijkstra(graph, start, end, preference);
      break;
  }

  const t1 = performance.now();
  output.executionMs = +(t1 - t0).toFixed(3);
  output.algorithm = algorithm;
  return output;
}

/**
 * Find all routes (one per algorithm) for comparison.
 * @param {CityGraph} graph
 * @param {number} start
 * @param {number} end
 * @param {string} preference
 * @param {Object} canvasSize
 * @returns {Array} array of route results
 */
function findAllRoutes(graph, start, end, preference, canvasSize) {
  const algorithms = ['dijkstra', 'astar', 'bellman'];
  const results = [];

  for (const algo of algorithms) {
    const output = runAlgorithm(algo, graph, start, end, preference, canvasSize);
    if (output.result) {
      output.result.executionMs = output.executionMs;
      results.push(output.result);
    }
  }

  // Sort by time (fastest first)
  results.sort((a, b) => a.timeMinutes - b.timeMinutes);
  return results;
}

/**
 * Format minutes to a human-readable string.
 * @param {number} minutes
 * @returns {string}
 */
function formatTime(minutes) {
  if (minutes < 1) return `${Math.round(minutes * 60)}s`;
  if (minutes < 60) return `${Math.round(minutes)} min`;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

/**
 * Get congestion status label and color.
 * @param {number} congestion - 0 to 1
 * @returns {{ label: string, color: string, cssClass: string }}
 */
function getCongestionStatus(congestion) {
  if (congestion < 0.3) return { label: 'Free Flow',  color: '#22c55e', cssClass: 'status-free' };
  if (congestion < 0.6) return { label: 'Moderate',   color: '#eab308', cssClass: 'status-moderate' };
  if (congestion < 0.8) return { label: 'Heavy',      color: '#f97316', cssClass: 'status-heavy' };
  return                       { label: 'Congested',  color: '#ef4444', cssClass: 'status-congested' };
}
