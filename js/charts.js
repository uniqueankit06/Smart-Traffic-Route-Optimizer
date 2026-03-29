/**
 * charts.js
 * Lightweight chart drawing using vanilla Canvas API.
 * No external chart library needed.
 */

'use strict';

// ─── Chart Colors ──────────────────────────────────────────────────────────────
const CHART_COLORS = {
  primary:  '#00d4ff',
  accent:   '#7c3aed',
  success:  '#22c55e',
  warning:  '#eab308',
  danger:   '#ef4444',
  orange:   '#f97316',
};

// ─── Helper: Get CSS variable value ───────────────────────────────────────────
function getCSSVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

// ─── Bar Chart: Hourly Traffic Volume ─────────────────────────────────────────
function drawHourlyChart(canvasId, data) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.parentElement.clientWidth;
  const H = canvas.parentElement.clientHeight;

  canvas.width  = W * dpr;
  canvas.height = H * dpr;
  canvas.style.width  = `${W}px`;
  canvas.style.height = `${H}px`;
  ctx.scale(dpr, dpr);

  const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
  const textColor  = isDark ? '#7fa8c9' : '#4a7090';
  const gridColor  = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
  const bgColor    = isDark ? '#0d1b2e' : '#ffffff';

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, W, H);

  const pad = { top: 20, right: 15, bottom: 40, left: 45 };
  const chartW = W - pad.left - pad.right;
  const chartH = H - pad.top  - pad.bottom;

  const maxVol = Math.max(...data.map(d => d.volume));
  const barW   = chartW / data.length;

  // Grid lines + Y labels
  const gridLines = 5;
  ctx.font = '10px Inter, sans-serif';
  ctx.fillStyle = textColor;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';

  for (let i = 0; i <= gridLines; i++) {
    const y = pad.top + chartH - (i / gridLines) * chartH;
    const val = Math.round((i / gridLines) * maxVol);

    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(W - pad.right, y);
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.fillText(val.toString(), pad.left - 5, y);
  }

  // Bars + gradient
  data.forEach((d, i) => {
    const bh = (d.volume / maxVol) * chartH;
    const bx = pad.left + i * barW + 1;
    const by = pad.top + chartH - bh;
    const bw = barW - 2;

    // Determine color by hour (rush hours = orange/red)
    const isRush = (d.hour >= 7 && d.hour <= 9) || (d.hour >= 16 && d.hour <= 18);
    const color  = isRush ? CHART_COLORS.orange : CHART_COLORS.primary;

    const grad = ctx.createLinearGradient(bx, by, bx, by + bh);
    grad.addColorStop(0, color);
    grad.addColorStop(1, color + '33');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, [3, 3, 0, 0]);
    ctx.fill();

    // X labels (every 3 hours)
    if (i % 3 === 0) {
      ctx.fillStyle = textColor;
      ctx.font = '10px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(d.label, bx + bw / 2, pad.top + chartH + 6);
    }
  });

  // Title overlay
  ctx.fillStyle = isDark ? 'rgba(0,212,255,0.8)' : 'rgba(0,100,180,0.8)';
  ctx.font = '600 11px Inter, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('Vehicles/hour', pad.left, 4);
}

// ─── Donut Chart: Road Type Congestion ────────────────────────────────────────
function drawRoadTypeChart(canvasId, graph) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.parentElement.clientWidth;
  const H = canvas.parentElement.clientHeight;

  canvas.width  = W * dpr;
  canvas.height = H * dpr;
  canvas.style.width  = `${W}px`;
  canvas.style.height = `${H}px`;
  ctx.scale(dpr, dpr);

  const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
  ctx.clearRect(0, 0, W, H);

  // Aggregate by road type
  const types = { highway: { total: 0, count: 0 }, arterial: { total: 0, count: 0 }, local: { total: 0, count: 0 } };
  graph.edges.forEach(e => {
    if (types[e.type]) {
      types[e.type].total += e.congestion;
      types[e.type].count++;
    }
  });

  const segments = [
    { label: 'Highway',  value: types.highway.total / (types.highway.count || 1),  color: CHART_COLORS.primary },
    { label: 'Arterial', value: types.arterial.total / (types.arterial.count || 1), color: CHART_COLORS.accent },
    { label: 'Local',    value: types.local.total / (types.local.count || 1),       color: CHART_COLORS.warning },
  ];

  const cx = W / 2 - 30;
  const cy = H / 2;
  const outerR = Math.min(cx, cy) * 0.75;
  const innerR = outerR * 0.55;
  const total  = segments.reduce((s, seg) => s + seg.value, 0);

  let angle = -Math.PI / 2;

  segments.forEach(seg => {
    const slice = (seg.value / total) * Math.PI * 2;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, outerR, angle, angle + slice);
    ctx.closePath();
    ctx.fillStyle = seg.color;
    ctx.shadowColor = seg.color;
    ctx.shadowBlur = 10;
    ctx.fill();

    // Inner cutout
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, innerR, angle, angle + slice);
    ctx.closePath();
    ctx.fillStyle = isDark ? '#0d1b2e' : '#ffffff';
    ctx.shadowBlur = 0;
    ctx.fill();

    angle += slice;
    ctx.restore();
  });

  // Center text
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isDark ? '#e2edf9' : '#1a2e42';
  ctx.font = '700 18px Inter, sans-serif';
  ctx.fillText(`${Math.round((total / 3) * 100)}%`, cx, cy - 6);
  ctx.font = '11px Inter, sans-serif';
  ctx.fillStyle = isDark ? '#7fa8c9' : '#4a7090';
  ctx.fillText('Avg Load', cx, cy + 10);

  // Legend
  const legendX = W - 90;
  const legendStartY = H / 2 - (segments.length * 22) / 2;

  segments.forEach((seg, i) => {
    const ly = legendStartY + i * 24;
    ctx.beginPath();
    ctx.arc(legendX, ly + 6, 5, 0, Math.PI * 2);
    ctx.fillStyle = seg.color;
    ctx.fill();
    ctx.fillStyle = isDark ? '#e2edf9' : '#1a2e42';
    ctx.font = '12px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`${seg.label}: ${Math.round(seg.value * 100)}%`, legendX + 12, ly);
  });
}

// ─── Build Edge Stats Table ────────────────────────────────────────────────────
function buildEdgeStatsTable(graph) {
  const tbody = document.getElementById('edge-stats-body');
  if (!tbody) return;

  tbody.innerHTML = '';

  const edges = [...graph.edges]
    .sort((a, b) => b.congestion - a.congestion)
    .slice(0, 20);

  edges.forEach(edge => {
    const fromLabel = graph.getNode(edge.from).label;
    const toLabel   = graph.getNode(edge.to).label;
    const status    = getCongestionStatus(edge.congestion);
    const effSpeed  = Math.round(edge.speed * (1 - edge.congestion * 0.7));
    const travelMin = Math.round((edge.dist / effSpeed) * 60);

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${fromLabel} ↔ ${toLabel}</td>
      <td>${edge.dist.toFixed(1)}</td>
      <td>${edge.speed} km/h</td>
      <td>
        <div style="display:flex;align-items:center;gap:8px;">
          <div style="flex:1;height:6px;background:var(--clr-surface-3);border-radius:3px;overflow:hidden;">
            <div style="width:${Math.round(edge.congestion*100)}%;height:100%;background:${status.color};border-radius:3px;"></div>
          </div>
          <span style="font-size:11px;color:${status.color};width:35px;">${Math.round(edge.congestion*100)}%</span>
        </div>
      </td>
      <td>${travelMin} min</td>
      <td><span class="status-badge ${status.cssClass}">${status.label}</span></td>
    `;
    tbody.appendChild(tr);
  });
}

// ─── Refresh All Analytics Charts ─────────────────────────────────────────────
function refreshAnalytics(simulator, graph) {
  const hourlyData = simulator.getHourlyData();
  drawHourlyChart('hourly-chart', hourlyData);
  drawRoadTypeChart('road-type-chart', graph);
  buildEdgeStatsTable(graph);
}
