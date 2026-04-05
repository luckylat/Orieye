// solver-worker.js - Web Worker for BFS optimal solution search

const EPS = 1e-9;

// Lightweight geometry for the worker (no imports in workers)
function lineFromTwoPoints(p1, p2) {
  const a = p1.y - p2.y;
  const b = p2.x - p1.x;
  const c = p1.x * p2.y - p2.x * p1.y;
  const norm = Math.sqrt(a * a + b * b);
  return { a: a / norm, b: b / norm, c: c / norm };
}

function linesEqual(l1, l2) {
  if (!linesParallel(l1, l2)) return false;
  if (Math.abs(l1.a - l2.a) < EPS && Math.abs(l1.b - l2.b) < EPS) {
    return Math.abs(l1.c - l2.c) < EPS;
  }
  if (Math.abs(l1.a + l2.a) < EPS && Math.abs(l1.b + l2.b) < EPS) {
    return Math.abs(l1.c + l2.c) < EPS;
  }
  return false;
}

function linesParallel(l1, l2) {
  return Math.abs(l1.a * l2.b - l1.b * l2.a) < EPS;
}

function lineIntersection(l1, l2) {
  const det = l1.a * l2.b - l2.a * l1.b;
  if (Math.abs(det) < EPS) return null;
  return {
    x: (l1.b * l2.c - l2.b * l1.c) / det,
    y: (l2.a * l1.c - l1.a * l2.c) / det
  };
}

function midline(l1, l2) {
  const dot = l1.a * l2.a + l1.b * l2.b;
  const a2 = dot > 0 ? l2.a : -l2.a;
  const b2 = dot > 0 ? l2.b : -l2.b;
  const c2 = dot > 0 ? l2.c : -l2.c;
  const a = l1.a + a2;
  const b = l1.b + b2;
  const c = l1.c + c2;
  const norm = Math.sqrt(a * a + b * b);
  if (norm < EPS) return null;
  return { a: a / norm, b: b / norm, c: c / norm };
}

function angleBisectors(l1, l2) {
  const results = [];
  for (const sign of [1, -1]) {
    const a = l1.a + sign * l2.a;
    const b = l1.b + sign * l2.b;
    const c = l1.c + sign * l2.c;
    const norm = Math.sqrt(a * a + b * b);
    if (norm > EPS) {
      results.push({ a: a / norm, b: b / norm, c: c / norm });
    }
  }
  return results;
}

function perpBisector(p1, p2) {
  const mx = (p1.x + p2.x) / 2;
  const my = (p1.y + p2.y) / 2;
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const a = dx;
  const b = dy;
  const c = -(dx * mx + dy * my);
  const norm = Math.sqrt(a * a + b * b);
  return { a: a / norm, b: b / norm, c: c / norm };
}

function isInSquare(p) {
  return p.x > -EPS && p.x < 1 + EPS && p.y > -EPS && p.y < 1 + EPS;
}

function lineClipsSquare(line) {
  const { a, b, c } = line;
  const pts = [];
  if (Math.abs(b) > EPS) {
    const y = -c / b;
    if (y > -EPS && y < 1 + EPS) pts.push({ x: 0, y: Math.max(0, Math.min(1, y)) });
    const y2 = -(a + c) / b;
    if (y2 > -EPS && y2 < 1 + EPS) pts.push({ x: 1, y: Math.max(0, Math.min(1, y2)) });
  }
  if (Math.abs(a) > EPS) {
    const x = -c / a;
    if (x > -EPS && x < 1 + EPS) pts.push({ x: Math.max(0, Math.min(1, x)), y: 0 });
    const x2 = -(b + c) / a;
    if (x2 > -EPS && x2 < 1 + EPS) pts.push({ x: Math.max(0, Math.min(1, x2)), y: 1 });
  }
  const unique = [];
  for (const p of pts) {
    if (!unique.some(q => Math.abs(p.x - q.x) < EPS && Math.abs(p.y - q.y) < EPS)) {
      unique.push(p);
    }
  }
  return unique.length >= 2;
}

function pointsEqual(p1, p2) {
  return Math.abs(p1.x - p2.x) < EPS && Math.abs(p1.y - p2.y) < EPS;
}

// State: { lines: [], points: [] }
function createInitialState() {
  const lines = [
    lineFromTwoPoints({ x: 0, y: 0 }, { x: 1, y: 0 }), // bottom
    lineFromTwoPoints({ x: 1, y: 0 }, { x: 1, y: 1 }), // right
    lineFromTwoPoints({ x: 1, y: 1 }, { x: 0, y: 1 }), // top
    lineFromTwoPoints({ x: 0, y: 1 }, { x: 0, y: 0 })  // left
  ];
  const points = [
    { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }
  ];
  return { lines, points };
}

function addLineToState(state, newLine) {
  if (!lineClipsSquare(newLine)) return false;
  if (state.lines.some(l => linesEqual(l, newLine))) return false;

  state.lines.push(newLine);

  // Compute new intersection points
  for (let i = 0; i < state.lines.length - 1; i++) {
    const pt = lineIntersection(newLine, state.lines[i]);
    if (pt && isInSquare(pt) && !state.points.some(p => pointsEqual(p, pt))) {
      state.points.push(pt);
    }
  }
  return true;
}

function cloneState(state) {
  return {
    lines: state.lines.map(l => ({ ...l })),
    points: state.points.map(p => ({ ...p }))
  };
}

// Generate all possible new lines from a state
function generateMoves(state) {
  const moves = [];
  const { lines, points } = state;

  // Line-to-line folds
  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      if (linesParallel(lines[i], lines[j])) {
        const mid = midline(lines[i], lines[j]);
        if (mid && !state.lines.some(l => linesEqual(l, mid)) && lineClipsSquare(mid)) {
          moves.push(mid);
        }
      } else {
        const bisectors = angleBisectors(lines[i], lines[j]);
        for (const bis of bisectors) {
          if (!state.lines.some(l => linesEqual(l, bis)) && lineClipsSquare(bis)) {
            moves.push(bis);
          }
        }
      }
    }
  }

  // Through-two-points folds
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      const line = lineFromTwoPoints(points[i], points[j]);
      if (!state.lines.some(l => linesEqual(l, line)) && lineClipsSquare(line)) {
        moves.push(line);
      }
    }
  }

  // Point-to-point folds (perpendicular bisector)
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      const line = perpBisector(points[i], points[j]);
      if (!state.lines.some(l => linesEqual(l, line)) && lineClipsSquare(line)) {
        moves.push(line);
      }
    }
  }

  // Deduplicate moves
  const unique = [];
  for (const m of moves) {
    if (!unique.some(u => linesEqual(u, m))) {
      unique.push(m);
    }
  }
  return unique;
}

// BFS to find minimum folds
function solve(targetP1, targetP2, maxDepth = 7) {
  const targetLine = lineFromTwoPoints(targetP1, targetP2);

  // Check if target is already an edge
  const initial = createInitialState();
  if (initial.lines.some(l => linesEqual(l, targetLine))) {
    return { minFolds: 0, found: true };
  }

  // BFS
  let queue = [{ state: initial, depth: 0 }];
  let visited = new Set();
  visited.add(stateHash(initial));

  for (let depth = 1; depth <= maxDepth; depth++) {
    const nextQueue = [];

    for (const { state } of queue) {
      const moves = generateMoves(state);

      for (const move of moves) {
        const newState = cloneState(state);
        if (!addLineToState(newState, move)) continue;

        // Check if target is now present
        if (newState.lines.some(l => linesEqual(l, targetLine))) {
          return { minFolds: depth, found: true };
        }

        const hash = stateHash(newState);
        if (!visited.has(hash)) {
          visited.add(hash);
          nextQueue.push({ state: newState, depth });
        }
      }
    }

    queue = nextQueue;

    // Report progress
    self.postMessage({ type: 'progress', depth, queueSize: queue.length });

    if (queue.length === 0) break;

    // Safety limit
    if (visited.size > 500000) {
      return { minFolds: -1, found: false, reason: 'search space too large' };
    }
  }

  return { minFolds: -1, found: false, reason: 'no solution within depth limit' };
}

function stateHash(state) {
  // Hash based on sorted line representations
  const lineKeys = state.lines.map(l => {
    // Normalize sign: ensure a > 0, or if a == 0, b > 0
    let { a, b, c } = l;
    if (a < -EPS || (Math.abs(a) < EPS && b < -EPS)) {
      a = -a; b = -b; c = -c;
    }
    return `${a.toFixed(8)},${b.toFixed(8)},${c.toFixed(8)}`;
  });
  lineKeys.sort();
  return lineKeys.join('|');
}

// Handle messages from main thread
self.onmessage = function(e) {
  const { type, data } = e.data;

  if (type === 'solve') {
    const result = solve(data.p1, data.p2, data.maxDepth || 7);
    self.postMessage({ type: 'result', result });
  }
};
