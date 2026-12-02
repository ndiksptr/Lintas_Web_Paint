// Hand-drawn ("sketchy") geometry generator, written from scratch.
//
// Every function returns "ops": a flat list of path commands
//   ['M', x, y] | ['L', x, y] | ['C', x1, y1, x2, y2, x, y] | ['Q', x1, y1, x, y] | ['Z']
// that can be turned into a Canvas Path2D or an SVG path string.
//
// The idea: points get a small random offset, straight lines become slightly
// bowed bezier curves, and each outline is drawn twice with a different
// offset (F-20). The randomness comes from a seeded RNG (F-21).

import { createRng } from './rng.js';

const MAX_OFFSET = 2;

function jitterFactory(rnd, roughness) {
  return (amount, gain = 1) => roughness * gain * (rnd() * 2 - 1) * amount;
}

/** One bowed, jittered line from (x1,y1) to (x2,y2). */
function roughLine(x1, y1, x2, y2, rnd, roughness, overlay, ops, move = true) {
  const j = jitterFactory(rnd, roughness);
  const len = Math.hypot(x2 - x1, y2 - y1);
  const gain = len < 200 ? 1 : len > 500 ? 0.4 : -0.0016668 * len + 1.233334;
  let offset = MAX_OFFSET;
  if (offset * offset * 100 > len * len) offset = len / 10;
  const o = overlay ? offset / 2 : offset;
  const diverge = 0.2 + rnd() * 0.2;
  const midX = j((MAX_OFFSET * (y2 - y1)) / 200, gain);
  const midY = j((MAX_OFFSET * (x1 - x2)) / 200, gain);
  if (move) ops.push(['M', x1 + j(o, gain), y1 + j(o, gain)]);
  ops.push([
    'C',
    midX + x1 + (x2 - x1) * diverge + j(o, gain),
    midY + y1 + (y2 - y1) * diverge + j(o, gain),
    midX + x1 + 2 * (x2 - x1) * diverge + j(o, gain),
    midY + y1 + 2 * (y2 - y1) * diverge + j(o, gain),
    x2 + j(o, gain),
    y2 + j(o, gain),
  ]);
}

/** Catmull-Rom spline through points, converted to cubic beziers. */
export function splineOps(pts, ops, closed = false) {
  const n = pts.length;
  if (n < 2) return ops;
  ops.push(['M', pts[0][0], pts[0][1]]);
  if (n === 2) {
    ops.push(['L', pts[1][0], pts[1][1]]);
    return ops;
  }
  const get = (i) => {
    if (closed) return pts[(i + n) % n];
    return pts[Math.max(0, Math.min(n - 1, i))];
  };
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    ops.push([
      'C',
      p1[0] + (p2[0] - p0[0]) / 6,
      p1[1] + (p2[1] - p0[1]) / 6,
      p2[0] - (p3[0] - p1[0]) / 6,
      p2[1] - (p3[1] - p1[1]) / 6,
      p2[0],
      p2[1],
    ]);
  }
  if (closed) ops.push(['Z']);
  return ops;
}

/** Polyline (straight segments), drawn once or twice. */
export function linearOps(points, { roughness, seed, multi = true }) {
  const rnd = createRng(seed);
  const ops = [];
  const passes = multi && roughness > 0 ? 2 : 1;
  for (let p = 0; p < passes; p++) {
    for (let i = 0; i < points.length - 1; i++) {
      const [x1, y1] = points[i];
      const [x2, y2] = points[i + 1];
      roughLine(x1, y1, x2, y2, rnd, roughness, p === 1, ops);
    }
  }
  return ops;
}

/** Smooth curve through points, with jitter on every point. */
export function curveOps(points, { roughness, seed, multi = true }) {
  const rnd = createRng(seed);
  const j = jitterFactory(rnd, roughness);
  const ops = [];
  const passes = multi && roughness > 0 ? 2 : 1;
  for (let p = 0; p < passes; p++) {
    const amt = p === 0 ? 1 : 1.5;
    const pts = points.map(([x, y]) => [x + j(amt), y + j(amt)]);
    splineOps(pts, ops);
  }
  return ops;
}

/**
 * Closed polygon with optional rounded corners.
 * Straight edges use roughLine, corners use a jittered curve.
 */
export function polygonOps(vertices, radius, { roughness, seed, multi = true }) {
  const rnd = createRng(seed);
  const j = jitterFactory(rnd, roughness);
  const ops = [];
  const passes = multi && roughness > 0 ? 2 : 1;
  const n = vertices.length;
  const corners = roundedCorners(vertices, radius);
  for (let p = 0; p < passes; p++) {
    const overlay = p === 1;
    if (!radius) {
      for (let i = 0; i < n; i++) {
        const a = vertices[i], b = vertices[(i + 1) % n];
        roughLine(a[0], a[1], b[0], b[1], rnd, roughness, overlay, ops);
      }
      continue;
    }
    for (let i = 0; i < n; i++) {
      const c = corners[i];
      const next = corners[(i + 1) % n];
      // corner curve: from c.in through vertex to c.out
      const o = overlay ? 0.5 : 1;
      ops.push(['M', c.in[0] + j(o), c.in[1] + j(o)]);
      ops.push([
        'Q',
        c.v[0] + j(o),
        c.v[1] + j(o),
        c.out[0] + j(o),
        c.out[1] + j(o),
      ]);
      roughLine(c.out[0], c.out[1], next.in[0], next.in[1], rnd, roughness, overlay, ops);
    }
  }
  return ops;
}

/** For each vertex, the points where the rounded corner starts and ends. */
function roundedCorners(vertices, radius) {
  const n = vertices.length;
  return vertices.map((v, i) => {
    const prev = vertices[(i - 1 + n) % n];
    const next = vertices[(i + 1) % n];
    const dPrev = Math.hypot(prev[0] - v[0], prev[1] - v[1]) || 1;
    const dNext = Math.hypot(next[0] - v[0], next[1] - v[1]) || 1;
    const r = Math.min(radius, dPrev / 2, dNext / 2);
    return {
      v,
      in: [v[0] + ((prev[0] - v[0]) / dPrev) * r, v[1] + ((prev[1] - v[1]) / dPrev) * r],
      out: [v[0] + ((next[0] - v[0]) / dNext) * r, v[1] + ((next[1] - v[1]) / dNext) * r],
    };
  });
}

/** Outline of a (possibly rounded) polygon as a dense point list, for fills. */
export function polygonOutline(vertices, radius) {
  if (!radius) return vertices.slice();
  const out = [];
  for (const c of roundedCorners(vertices, radius)) {
    for (let t = 0; t <= 1.0001; t += 0.25) {
      const a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, d = t * t;
      out.push([a * c.in[0] + b * c.v[0] + d * c.out[0], a * c.in[1] + b * c.v[1] + d * c.out[1]]);
    }
  }
  return out;
}

/** Ellipse points used for both the outline and its fill. */
export function ellipsePoints(cx, cy, rx, ry, steps = 0) {
  const perimeter = Math.PI * Math.sqrt((rx * rx + ry * ry) / 2) * 2;
  const n = steps || Math.max(12, Math.min(64, Math.ceil(perimeter / 18)));
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  return pts;
}

export function ellipseOps(cx, cy, rx, ry, { roughness, seed, multi = true }) {
  const rnd = createRng(seed);
  const j = jitterFactory(rnd, roughness);
  const ops = [];
  if (roughness <= 0) {
    return splineOps(ellipsePoints(cx, cy, rx, ry), ops, true);
  }
  const passes = multi ? 2 : 1;
  const perimeter = Math.PI * Math.sqrt((rx * rx + ry * ry) / 2) * 2;
  const n = Math.max(10, Math.min(48, Math.ceil(perimeter / 24)));
  const inc = (Math.PI * 2) / n;
  for (let p = 0; p < passes; p++) {
    const rxj = rx + j(rx * 0.04);
    const ryj = ry + j(ry * 0.04);
    const start = rnd() * Math.PI * 2;
    // overshoot a little past the start, like a real pen stroke
    const overlap = inc * (0.3 + rnd() * 0.5);
    const pts = [];
    for (let a = start; a < start + Math.PI * 2 + overlap; a += inc) {
      pts.push([cx + rxj * Math.cos(a) + j(1.2), cy + ryj * Math.sin(a) + j(1.2)]);
    }
    const end = start + Math.PI * 2 + overlap;
    pts.push([cx + rxj * 0.985 * Math.cos(end) + j(1), cy + ryj * 0.985 * Math.sin(end) + j(1)]);
    splineOps(pts, ops);
  }
  return ops;
}

/**
 * Hachure (or cross-hatch) fill: parallel jittered lines clipped to a polygon (F-23).
 */
export function hachureOps(polygon, { gap, angle = -41, roughness, seed, cross = false }) {
  const rnd = createRng(seed + 7);
  const ops = [];
  const angles = cross ? [angle, angle + 90] : [angle];
  for (const ang of angles) {
    for (const [a, b] of scanlineSegments(polygon, gap, ang)) {
      roughLine(a[0], a[1], b[0], b[1], rnd, roughness * 0.6, false, ops);
    }
  }
  return ops;
}

function scanlineSegments(polygon, gap, angleDeg) {
  if (polygon.length < 3 || gap <= 0) return [];
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad), sin = Math.sin(rad);
  // rotate polygon so the hachure lines become horizontal
  const rot = polygon.map(([x, y]) => [x * cos + y * sin, -x * sin + y * cos]);
  let minY = Infinity, maxY = -Infinity;
  for (const p of rot) {
    if (p[1] < minY) minY = p[1];
    if (p[1] > maxY) maxY = p[1];
  }
  const segs = [];
  const n = rot.length;
  for (let y = minY + gap / 2; y < maxY; y += gap) {
    const xs = [];
    for (let i = 0; i < n; i++) {
      const a = rot[i], b = rot[(i + 1) % n];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
        xs.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      }
    }
    xs.sort((p, q) => p - q);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const inset = Math.min(1, (xs[i + 1] - xs[i]) / 4);
      const x1 = xs[i] + inset, x2 = xs[i + 1] - inset;
      if (x2 - x1 < 1) continue;
      // rotate back
      segs.push([
        [x1 * cos - y * sin, x1 * sin + y * cos],
        [x2 * cos - y * sin, x2 * sin + y * cos],
      ]);
    }
  }
  return segs;
}

/** Plain closed path through a polygon (used for solid fills). */
export function polygonFillOps(points) {
  const ops = [['M', points[0][0], points[0][1]]];
  for (let i = 1; i < points.length; i++) ops.push(['L', points[i][0], points[i][1]]);
  ops.push(['Z']);
  return ops;
}
