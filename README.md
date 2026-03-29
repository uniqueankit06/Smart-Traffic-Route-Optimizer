# Smart Traffic Route Optimizer 🚦

<div align="center">
  <img src="https://img.shields.io/badge/JavaScript-ES6+-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" />
  <img src="https://img.shields.io/badge/HTML5-Canvas-E34F26?style=for-the-badge&logo=html5&logoColor=white" />
  <img src="https://img.shields.io/badge/CSS3-Vanilla-1572B6?style=for-the-badge&logo=css3&logoColor=white" />
  <img src="https://img.shields.io/badge/Algorithm-Dijkstra%20%7C%20A*%20%7C%20Bellman--Ford-7C3AED?style=for-the-badge" />
  <img src="https://img.shields.io/badge/License-MIT-22C55E?style=for-the-badge" />
</div>

<br/>

> A real-time, AI-inspired Smart City Traffic Route Optimizer built with pure HTML, CSS, and JavaScript — no dependencies, no build tools. Features three classic pathfinding algorithms, live congestion simulation, animated map visualization, and a full analytics dashboard.

---

## 🌟 Live Demo

Open `index.html` in any modern browser — no server or install required.

---

## ✨ Features

### 🗺️ Interactive Traffic Map
- **Canvas-rendered** city network with 24 nodes and 50+ road segments
- Real-time **color-coded congestion** (green → yellow → orange → red)
- **Animated route visualization** with gradient dash-lines and a moving vehicle marker
- **Node tooltips** on hover with traffic load info
- Click any node to **view its details** and set it as origin/destination

### 🧠 Pathfinding Algorithms
| Algorithm | Time Complexity | Best For |
|-----------|----------------|----------|
| **Dijkstra's** | O((V+E) log V) | Guaranteed shortest path |
| **A\*** | O(b^d) | Fast heuristic search |
| **Bellman-Ford** | O(V·E) | Handles complex weights |

- All 3 algorithms run in parallel for **comparison mode**
- Results display travel time, distance, and road congestion per route
- Execution time displayed in milliseconds

### 🚦 Real-Time Traffic Simulation
- **Time-of-day model** — congestion peaks during rush hours (7-9 AM, 4-6 PM)
- **Random incidents**: accidents, roadworks, floods, breakdowns, police checks
- Congestion **drift algorithm** — smooth, realistic traffic flow changes
- Customizable simulation speed (1–10 second intervals)

### 📊 Analytics Dashboard
- KPI cards: routes calculated, avg travel time, time saved, network efficiency
- **Hourly traffic volume** bar chart (canvas-rendered)
- **Road type congestion** donut chart
- **Algorithm performance** comparison bars
- **Edge statistics table** (top 20 congested roads)

### 📋 Route History
- Searchable & filterable route history
- One-click **Re-run** to replay any past route
- Clear history with one button

### 🎨 UI/UX
- **Dark mode** (default) + **Light mode** toggle
- Glassmorphism panels with backdrop blur
- Smooth CSS animations and micro-interactions
- Fully **keyboard accessible** (ARIA labels, roles)
- Responsive layout (mobile-friendly collapsing)
- Keyboard shortcuts (see below)

---

## 🏗️ Project Structure

```
smart-traffic-route-optimizer/
│
├── index.html                 # Main entry point (semantic HTML5)
│
├── styles/
│   ├── main.css               # Design system, tokens, layout, utilities
│   └── components.css         # UI components: panels, forms, buttons, cards
│
├── js/
│   ├── cityGraph.js           # Graph data structure + city network data
│   ├── algorithms.js          # Dijkstra's, A*, Bellman-Ford + MinHeap
│   ├── trafficSimulator.js    # Real-time traffic simulation engine
│   ├── mapRenderer.js         # Canvas-based map renderer + interactions
│   ├── charts.js              # Vanilla canvas charts (bar, donut, table)
│   ├── ui.js                  # UI management (views, toasts, panels)
│   └── app.js                 # Application entry point + orchestration
│
├── .gitignore
├── LICENSE
└── README.md
```

---

## 🚀 Getting Started

### Option 1: Open Directly
```bash
# Just open in browser — no server needed
open index.html
# or on Windows:
start index.html
```

### Option 2: Local HTTP Server (recommended for dev)
```bash
# Python 3
python -m http.server 8080

# Node.js (npx)
npx serve .

# Then open: http://localhost:8080
```

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl + Enter` | Find optimal route |
| `Escape` | Reset route |
| `T` | Toggle dark/light theme |
| `1` | Switch to Map view |
| `2` | Switch to Analytics view |
| `3` | Switch to History view |

---

## 🔬 Algorithm Details

### Dijkstra's Algorithm
- Uses a **binary min-heap** (priority queue) for O(log V) extraction
- Guarantees the globally shortest path in non-negative weight graphs
- Best for: accurate route optimization ignoring heuristics

### A* (A-Star) Algorithm
- Extends Dijkstra with a **Euclidean distance heuristic** (h(n))
- Explores fewer nodes than Dijkstra for typical road networks
- Best for: fast routing with good spatial locality

### Bellman-Ford Algorithm
- Relaxes all edges V-1 times
- Handles any edge weights (including hypothetical negative scenarios)
- Includes **negative cycle detection**
- Best for: correctness guarantee with complex weight models

### Edge Weight Model
```
effectiveSpeed = speedLimit / (1 + congestion × 2.5)
travelTime     = (distance / effectiveSpeed) × 60  minutes

Preferences:
  fastest  → minimize travelTime
  shortest → minimize distance
  eco      → penalize high-speed roads
```

---

## 🧩 City Network

- **24 nodes** representing diverse city locations:
  - Hubs, Transit stations, Commercial zones
  - Residential areas, Industrial zones, Educational campuses
  - Medical centers, Government buildings, Recreational venues
- **50+ bidirectional edges** with:
  - Distance (km), speed limits, road type (highway / arterial / local)
  - Dynamic congestion (0–100%) updated every simulation tick
  - Incident support (closed edges render as dashed red)

---

## 🛠️ Technologies Used

| Technology | Purpose |
|-----------|---------|
| **HTML5 Canvas** | Map rendering, chart drawing |
| **Vanilla CSS** | Design system, animations, glassmorphism |
| **Vanilla JavaScript (ES6+)** | All logic, no frameworks |
| **CSS Custom Properties** | Theme tokens, easy dark/light switching |
| **ResizeObserver API** | Responsive canvas resizing |
| **Web Animations** | Particle effects, route animation |
| **localStorage** | Theme persistence |

---

## 📈 Performance

- All algorithms run in **< 5ms** for the 24-node network
- Canvas redraws at **60 FPS** using `requestAnimationFrame`
- Simulation updates every **1–10 seconds** (configurable)
- No DOM thrashing — canvas batches all drawing ops

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Commit your changes: `git commit -m 'Add some feature'`
4. Push to the branch: `git push origin feature/my-feature`
5. Open a Pull Request

### Ideas for Contributions
- [ ] Add more city nodes and real-world road data
- [ ] Implement Floyd-Warshall for all-pairs shortest paths
- [ ] Add turn-by-turn directions panel
- [ ] Export route as GeoJSON
- [ ] Add traffic heat map overlay
- [ ] Implement vehicle routing (multi-stop)

---

## 📄 License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

---

## 👏 Acknowledgements

- Inspired by real-world smart city traffic management systems
- Pathfinding algorithms based on classical graph theory
- City network inspired by urban planning principles

---

<div align="center">
  <p>Built with ❤️ | No dependencies, no build step, just open & run</p>
</div>
