/**
 * mapRenderer.js
 * Canvas-based renderer for the SmartCity traffic map.
 * Handles drawing nodes, edges, routes, animations, and interactions.
 */

'use strict';

// ─── Renderer Constants ────────────────────────────────────────────────────────
const NODE_RADIUS = 13;
const NODE_RADIUS_HUB = 18;
const EDGE_WIDTH_BASE = 3;
const EDGE_WIDTH_HIGHWAY = 5;
const FONT_NODE = '600 11px Inter, sans-serif';
const FONT_LABEL = '500 10px Inter, sans-serif';

// Node type styles
const NODE_STYLES = {
  hub:          { fill: '#00d4ff', stroke: '#7c3aed', size: 1.4, emoji: '🏛' },
  transit:      { fill: '#818cf8', stroke: '#4f46e5', size: 1.2, emoji: '🚉' },
  commercial:   { fill: '#fb923c', stroke: '#ea580c', size: 1.0, emoji: '🏪' },
  residential:  { fill: '#4ade80', stroke: '#16a34a', size: 0.9, emoji: '🏘' },
  industrial:   { fill: '#94a3b8', stroke: '#64748b', size: 1.0, emoji: '🏭' },
  educational:  { fill: '#f472b6', stroke: '#ec4899', size: 1.0, emoji: '🎓' },
  medical:      { fill: '#f87171', stroke: '#ef4444', size: 1.1, emoji: '🏥' },
  government:   { fill: '#fbbf24', stroke: '#f59e0b', size: 1.0, emoji: '🏛' },
  recreational: { fill: '#34d399', stroke: '#10b981', size: 1.0, emoji: '🏟' },
};

// ─── Map Renderer Class ────────────────────────────────────────────────────────
class MapRenderer {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {CityGraph} graph
   */
  constructor(canvas, graph) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.graph = graph;

    // State
    this.selectedRoute = null;   // Array of node ids forming the route
    this.routeEdges = [];        // Edges in the selected route
    this.hoveredNode = null;     // Currently hovered node id
    this.selectedNode = null;    // Currently clicked node id
    this.originNode = null;      // Route origin
    this.destNode = null;        // Route destination
    this.animFrame = 0;          // Animation frame counter
    this._rafId = null;          // requestAnimationFrame id
    this._routeAnimPhase = 0;    // Animated dash offset

    // Interaction state
    this._mouseX = 0;
    this._mouseY = 0;

    // Resize observer
    this._resizeObserver = new ResizeObserver(() => this._onResize());
    this._resizeObserver.observe(canvas.parentElement);

    // Event listeners
    canvas.addEventListener('mousemove', e => this._onMouseMove(e));
    canvas.addEventListener('click',     e => this._onClick(e));
    canvas.addEventListener('mouseleave',() => this._onMouseLeave());

    // Initial size
    this._onResize();
  }

  // ── Coordinate Helpers ────────────────────────────────────────────────────
  _nodePos(node) {
    return {
      x: node.x * this.canvas.width,
      y: node.y * this.canvas.height,
    };
  }

  _canvasPoint(e) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width  / rect.width;
    const scaleY = this.canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top)  * scaleY,
    };
  }

  _hitTestNode(cx, cy) {
    for (const node of this.graph.nodes) {
      const pos = this._nodePos(node);
      const r = this._nodeRadius(node) + 6;
      const dx = pos.x - cx;
      const dy = pos.y - cy;
      if (dx * dx + dy * dy <= r * r) return node;
    }
    return null;
  }

  _nodeRadius(node) {
    const style = NODE_STYLES[node.type] || NODE_STYLES.commercial;
    const base = node.type === 'hub' ? NODE_RADIUS_HUB : NODE_RADIUS;
    return base * style.size;
  }

  // ── Resize ────────────────────────────────────────────────────────────────
  _onResize() {
    const parent = this.canvas.parentElement;
    const dpr = window.devicePixelRatio || 1;
    const w = parent.clientWidth;
    const h = parent.clientHeight;
    this.canvas.width  = w * dpr;
    this.canvas.height = h * dpr;
    this.canvas.style.width  = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.scale(dpr, dpr);
    this._logicalW = w;
    this._logicalH = h;
  }

  // ── Main Draw Loop ────────────────────────────────────────────────────────
  startLoop() {
    const loop = () => {
      this._draw();
      this._rafId = requestAnimationFrame(loop);
      this._routeAnimPhase = (this._routeAnimPhase + 0.8) % 100;
      this.animFrame++;
    };
    loop();
  }

  stopLoop() {
    if (this._rafId) cancelAnimationFrame(this._rafId);
  }

  _draw() {
    const ctx = this.ctx;
    const W = this._logicalW || this.canvas.width;
    const H = this._logicalH || this.canvas.height;

    // Clear
    ctx.clearRect(0, 0, W, H);

    // Background grid
    this._drawGrid(ctx, W, H);

    // Draw edges
    this.graph.edges.forEach((edge, i) => this._drawEdge(ctx, edge, i));

    // Draw highlighted route on top
    if (this.selectedRoute && this.selectedRoute.length >= 2) {
      this._drawRoute(ctx);
    }

    // Draw nodes
    this.graph.nodes.forEach(node => this._drawNode(ctx, node));

    // Draw origin/dest markers
    if (this.originNode !== null) this._drawMarker(ctx, this.graph.nodes[this.originNode], 'origin');
    if (this.destNode   !== null) this._drawMarker(ctx, this.graph.nodes[this.destNode],   'dest');
  }

  // ── Grid ──────────────────────────────────────────────────────────────────
  _drawGrid(ctx, W, H) {
    const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
    const gridColor = isDark ? 'rgba(0,212,255,0.04)' : 'rgba(0,100,180,0.06)';

    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    const step = 60;

    for (let x = 0; x < W; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
  }

  // ── Edge Drawing ──────────────────────────────────────────────────────────
  _drawEdge(ctx, edge, i) {
    if (edge.isClosed) {
      this._drawClosedEdge(ctx, edge);
      return;
    }

    const fromNode = this.graph.getNode(edge.from);
    const toNode   = this.graph.getNode(edge.to);
    const from = this._nodePos(fromNode);
    const to   = this._nodePos(toNode);

    const congestionColor = this._congestionColor(edge.congestion);
    const isHighway = edge.type === 'highway';
    const isRouteEdge = this._isRouteEdge(i);

    if (isRouteEdge) return; // Route edges drawn separately

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);

    // Shadow for highways
    if (isHighway) {
      ctx.shadowColor = congestionColor + '44';
      ctx.shadowBlur  = 6;
    }

    ctx.strokeStyle = congestionColor;
    ctx.lineWidth = isHighway ? EDGE_WIDTH_HIGHWAY : EDGE_WIDTH_BASE;
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.75;
    ctx.stroke();
    ctx.restore();

    // Tiny congestion indicator on mid-point
    this._drawEdgeMidIndicator(ctx, from, to, edge.congestion);
  }

  _drawClosedEdge(ctx, edge) {
    const from = this._nodePos(this.graph.getNode(edge.from));
    const to   = this._nodePos(this.graph.getNode(edge.to));

    ctx.save();
    ctx.beginPath();
    ctx.setLineDash([6, 6]);
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.strokeStyle = '#ef444488';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  _drawEdgeMidIndicator(ctx, from, to, congestion) {
    const mx = (from.x + to.x) / 2;
    const my = (from.y + to.y) / 2;

    // Only show if congestion is high enough
    if (congestion < 0.6) return;

    const size = 4 + congestion * 3;
    ctx.save();
    ctx.globalAlpha = 0.6 + congestion * 0.4;
    ctx.fillStyle = this._congestionColor(congestion);
    ctx.shadowColor = this._congestionColor(congestion);
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.arc(mx, my, size / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // ── Route Drawing ─────────────────────────────────────────────────────────
  _isRouteEdge(edgeIndex) {
    return this.routeEdges.some(e => e.id === edgeIndex);
  }

  _drawRoute(ctx) {
    for (let i = 0; i < this.selectedRoute.length - 1; i++) {
      const fromId = this.selectedRoute[i];
      const toId   = this.selectedRoute[i + 1];
      const from   = this._nodePos(this.graph.getNode(fromId));
      const to     = this._nodePos(this.graph.getNode(toId));

      // Glow effect
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.strokeStyle = 'rgba(0, 212, 255, 0.25)';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.shadowColor = '#00d4ff';
      ctx.shadowBlur = 20;
      ctx.stroke();

      // Core animated route line
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);

      const grad = ctx.createLinearGradient(from.x, from.y, to.x, to.y);
      grad.addColorStop(0, '#00d4ff');
      grad.addColorStop(0.5, '#a78bfa');
      grad.addColorStop(1, '#7c3aed');

      ctx.strokeStyle = grad;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.setLineDash([12, 6]);
      ctx.lineDashOffset = -this._routeAnimPhase;
      ctx.shadowBlur = 8;
      ctx.shadowColor = '#00d4ff';
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.restore();
    }

    // Animated travel marker
    this._drawTravelMarker(ctx);
  }

  _drawTravelMarker(ctx) {
    if (!this.selectedRoute || this.selectedRoute.length < 2) return;

    const totalSeg = this.selectedRoute.length - 1;
    const progress = (this.animFrame % 180) / 180;
    const segProgress = progress * totalSeg;
    const segIdx = Math.min(Math.floor(segProgress), totalSeg - 1);
    const segFrac = segProgress - segIdx;

    const fromPos = this._nodePos(this.graph.getNode(this.selectedRoute[segIdx]));
    const toPos   = this._nodePos(this.graph.getNode(this.selectedRoute[segIdx + 1]));

    const x = fromPos.x + (toPos.x - fromPos.x) * segFrac;
    const y = fromPos.y + (toPos.y - fromPos.y) * segFrac;

    ctx.save();
    ctx.shadowColor = '#00d4ff';
    ctx.shadowBlur = 15;

    // Outer glow
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 212, 255, 0.2)';
    ctx.fill();

    // Car icon circle
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#00d4ff';
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.restore();
  }

  // ── Node Drawing ──────────────────────────────────────────────────────────
  _drawNode(ctx, node) {
    const pos = this._nodePos(node);
    const style = NODE_STYLES[node.type] || NODE_STYLES.commercial;
    const r = this._nodeRadius(node);
    const isHovered  = this.hoveredNode  === node.id;
    const isSelected = this.selectedNode === node.id;
    const isOnRoute  = this.selectedRoute && this.selectedRoute.includes(node.id);

    ctx.save();

    // Pulse ring for route nodes
    if (isOnRoute) {
      const pulseR = r + 4 + Math.sin(this.animFrame * 0.08) * 3;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, pulseR, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(0,212,255,0.4)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Hover ring
    if (isHovered && !isOnRoute) {
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, r + 5, 0, Math.PI * 2);
      ctx.strokeStyle = style.fill + '66';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Node shadow/glow
    ctx.shadowColor = isOnRoute ? '#00d4ff' : style.fill;
    ctx.shadowBlur  = isOnRoute ? 18 : (isHovered ? 12 : 6);

    // Node fill
    const grad = ctx.createRadialGradient(
      pos.x - r * 0.3, pos.y - r * 0.3, 0,
      pos.x, pos.y, r
    );
    grad.addColorStop(0, this._lightenColor(style.fill, 40));
    grad.addColorStop(1, style.fill);

    ctx.beginPath();
    ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    // Node border
    ctx.strokeStyle = isOnRoute ? '#00d4ff' : style.stroke;
    ctx.lineWidth = isSelected ? 2.5 : 1.5;
    ctx.stroke();

    ctx.shadowBlur = 0;

    // Node label
    ctx.font = FONT_NODE;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
    ctx.fillStyle = isDark ? '#0d1b2e' : '#0d1b2e';
    ctx.fillText(node.id.toString(), pos.x, pos.y - 4.5);

    // Node name label (shown on hover or for large nodes)
    if (isHovered || isOnRoute || node.type === 'hub') {
      const label = node.label;
      const labelWidth = ctx.measureText(label).width + 10;

      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 6;
      ctx.fillStyle = isDark ? 'rgba(5,11,26,0.9)' : 'rgba(255,255,255,0.95)';
      const lx = pos.x - labelWidth / 2;
      const ly = pos.y + r + 5;
      ctx.beginPath();
      ctx.roundRect(lx, ly, labelWidth, 16, 4);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.font = FONT_LABEL;
      ctx.fillStyle = isDark ? '#e2edf9' : '#1a2e42';
      ctx.fillText(label, pos.x, ly + 3);
    }

    ctx.restore();
  }

  // ── Markers ───────────────────────────────────────────────────────────────
  _drawMarker(ctx, node, type) {
    const pos = this._nodePos(node);
    const r   = this._nodeRadius(node);
    const color = type === 'origin' ? '#22c55e' : '#ef4444';
    const label = type === 'origin' ? 'A' : 'B';

    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur  = 15;

    // Pin body
    const pinH = 28;
    const pinW = 18;
    const tx = pos.x;
    const ty = pos.y - r - pinH;

    ctx.beginPath();
    ctx.arc(tx, ty, pinW / 2, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();

    // Pin point
    ctx.beginPath();
    ctx.moveTo(tx - 5, ty + pinW / 2 - 4);
    ctx.lineTo(tx + 5, ty + pinW / 2 - 4);
    ctx.lineTo(tx, pos.y - r);
    ctx.closePath();
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.font = '700 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    ctx.fillText(label, tx, ty);

    ctx.restore();
  }

  // ── Color Helpers ─────────────────────────────────────────────────────────
  _congestionColor(c) {
    if (c < 0.3) return '#22c55e';
    if (c < 0.6) return '#eab308';
    if (c < 0.8) return '#f97316';
    return '#ef4444';
  }

  _lightenColor(hex, pct) {
    const num = parseInt(hex.replace('#', ''), 16);
    const r = Math.min(255, (num >> 16) + pct);
    const g = Math.min(255, ((num >> 8) & 0xff) + pct);
    const b = Math.min(255, (num & 0xff) + pct);
    return `rgb(${r},${g},${b})`;
  }

  // ── Interaction ───────────────────────────────────────────────────────────
  _onMouseMove(e) {
    const pt = this._canvasPoint(e);
    this._mouseX = pt.x;
    this._mouseY = pt.y;

    const node = this._hitTestNode(pt.x, pt.y);
    const prevHovered = this.hoveredNode;
    this.hoveredNode = node ? node.id : null;

    // Update tooltip
    if (node) {
      this.canvas.style.cursor = 'pointer';
      this._showTooltip(e, node);
    } else {
      this.canvas.style.cursor = 'crosshair';
      this._hideTooltip();
    }
  }

  _onClick(e) {
    const pt = this._canvasPoint(e);
    const node = this._hitTestNode(pt.x, pt.y);
    if (node) {
      this.selectedNode = node.id;
      this._emitNodeSelect(node);
    }
  }

  _onMouseLeave() {
    this.hoveredNode = null;
    this._hideTooltip();
    this.canvas.style.cursor = 'default';
  }

  _emitNodeSelect(node) {
    const event = new CustomEvent('nodeSelected', { detail: node });
    this.canvas.dispatchEvent(event);
  }

  // ── Tooltip ───────────────────────────────────────────────────────────────
  _showTooltip(e, node) {
    const tooltip = document.getElementById('map-tooltip');
    if (!tooltip) return;

    const neighbors = this.graph.getNeighborEdges(node.id);
    const avgCong = neighbors.reduce((s, nb) => s + nb.edge.congestion, 0) / (neighbors.length || 1);

    tooltip.innerHTML = `
      <div style="font-weight:700; color:var(--clr-text); margin-bottom:4px;">${node.label}</div>
      <div style="color:var(--clr-text-muted); font-size:11px; text-transform:uppercase; margin-bottom:6px;">${node.type}</div>
      <div style="display:flex; gap:12px; font-size:11px;">
        <span>🔗 ${neighbors.length} roads</span>
        <span style="color:${this._congestionColor(avgCong)}">● ${Math.round(avgCong * 100)}% load</span>
      </div>
    `;

    const rect = this.canvas.getBoundingClientRect();
    const tooltipRect = tooltip.getBoundingClientRect();
    let left = e.clientX - rect.left + 15;
    let top  = e.clientY - rect.top  - 20;

    if (left + 200 > rect.width)  left = e.clientX - rect.left - 200;
    if (top  + 80  > rect.height) top  = e.clientY - rect.top  - 80;

    tooltip.style.left = `${left}px`;
    tooltip.style.top  = `${top}px`;
    tooltip.classList.remove('hidden');
  }

  _hideTooltip() {
    const tooltip = document.getElementById('map-tooltip');
    if (tooltip) tooltip.classList.add('hidden');
  }

  // ── Route Management ──────────────────────────────────────────────────────
  setRoute(routeResult) {
    if (!routeResult) {
      this.clearRoute();
      return;
    }
    this.selectedRoute = routeResult.path;
    this.routeEdges    = routeResult.edges;
  }

  clearRoute() {
    this.selectedRoute = null;
    this.routeEdges    = [];
  }

  setOrigin(nodeId) { this.originNode = nodeId; }
  setDest(nodeId)   { this.destNode   = nodeId; }
  clearPins()       { this.originNode = null; this.destNode = null; }

  getCanvasSize() {
    return { w: this._logicalW || 1000, h: this._logicalH || 700 };
  }

  /** Cleanup */
  destroy() {
    this.stopLoop();
    this._resizeObserver.disconnect();
    this.canvas.removeEventListener('mousemove', this._onMouseMove);
    this.canvas.removeEventListener('click',     this._onClick);
    this.canvas.removeEventListener('mouseleave',this._onMouseLeave);
  }
}

// ─── Singleton Export ──────────────────────────────────────────────────────────
// Instantiated in app.js after DOM ready
let mapRenderer = null;
