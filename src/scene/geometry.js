// Geometry helpers: bounds, rotation, hit testing.

import { POINT_TYPES } from './elements.js';

export function rotatePoint(x, y, cx, cy, angle) {
  if (!angle) return [x, y];
  const c = Math.cos(angle), s = Math.sin(angle);
  return [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c];
}

export function distance(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

export function distToSegment(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  if (!l2) return distance(p, a);
  let t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

/** Bounds of the points of a point-based element, relative to its x/y. */
export function pointsBounds(points) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of points) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return [minX, minY, maxX, maxY];
}

/** Unrotated box of an element: [x1, y1, x2, y2] in scene coordinates. */
export function getElementBox(el) {
  if (POINT_TYPES.has(el.type) && el.points) {
    const [a, b, c, d] = pointsBounds(curvePoints(el));
    return [el.x + a, el.y + b, el.x + c, el.y + d];
  }
  return [el.x, el.y, el.x + el.width, el.y + el.height];
}

export function getCenter(el) {
  const [x1, y1, x2, y2] = getElementBox(el);
  return [(x1 + x2) / 2, (y1 + y2) / 2];
}

const boundsCache = new WeakMap();

/** Axis-aligned bounds including rotation. Cached per element object. */
export function getElementBounds(el) {
  let b = boundsCache.get(el);
  if (b) return b;
  const [x1, y1, x2, y2] = getElementBox(el);
  if (!el.angle) {
    b = [x1, y1, x2, y2];
  } else {
    const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
    const corners = [
      rotatePoint(x1, y1, cx, cy, el.angle),
      rotatePoint(x2, y1, cx, cy, el.angle),
      rotatePoint(x2, y2, cx, cy, el.angle),
      rotatePoint(x1, y2, cx, cy, el.angle),
    ];
    b = [
      Math.min(...corners.map((p) => p[0])),
      Math.min(...corners.map((p) => p[1])),
      Math.max(...corners.map((p) => p[0])),
      Math.max(...corners.map((p) => p[1])),
    ];
  }
  // stroke and sketch jitter reach slightly outside the box
  const pad = (el.strokeWidth || 0) + 4;
  b = [b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad];
  boundsCache.set(el, b);
  return b;
}

export function getCommonBounds(elements, padded = false) {
  if (!elements.length) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const el of elements) {
    let b;
    if (padded) b = getElementBounds(el);
    else {
      const [x1, y1, x2, y2] = getElementBox(el);
      if (el.angle) {
        const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
        const pts = [[x1, y1], [x2, y1], [x2, y2], [x1, y2]].map(([x, y]) => rotatePoint(x, y, cx, cy, el.angle));
        b = [
          Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])),
          Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1])),
        ];
      } else b = [x1, y1, x2, y2];
    }
    if (b[0] < minX) minX = b[0];
    if (b[1] < minY) minY = b[1];
    if (b[2] > maxX) maxX = b[2];
    if (b[3] > maxY) maxY = b[3];
  }
  return [minX, minY, maxX, maxY];
}

export function boundsIntersect(a, b) {
  return a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
}

/** Convert a scene point into the element's unrotated frame. */
export function toLocal(el, x, y) {
  if (!el.angle) return [x, y];
  const [cx, cy] = getCenter(el);
  return rotatePoint(x, y, cx, cy, -el.angle);
}

function pointInPolygon([x, y], poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function distToPolygon(p, poly) {
  let d = Infinity;
  for (let i = 0; i < poly.length; i++) {
    d = Math.min(d, distToSegment(p, poly[i], poly[(i + 1) % poly.length]));
  }
  return d;
}

export function diamondVertices(x, y, w, h) {
  return [[x + w / 2, y], [x + w, y + h / 2], [x + w / 2, y + h], [x, y + h / 2]];
}

/** Outline polygon of a closed element in scene coordinates (rotation applied). */
export function getOutlinePolygon(el) {
  const [x1, y1, x2, y2] = getElementBox(el);
  const w = x2 - x1, h = y2 - y1;
  let poly;
  if (el.type === 'diamond') poly = diamondVertices(x1, y1, w, h);
  else if (el.type === 'ellipse') {
    poly = [];
    const n = 40;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      poly.push([x1 + w / 2 + (w / 2) * Math.cos(a), y1 + h / 2 + (h / 2) * Math.sin(a)]);
    }
  } else poly = [[x1, y1], [x2, y1], [x2, y2], [x1, y2]];
  if (!el.angle) return poly;
  const cx = x1 + w / 2, cy = y1 + h / 2;
  return poly.map(([x, y]) => rotatePoint(x, y, cx, cy, el.angle));
}

export function isFilled(el) {
  return el.backgroundColor && el.backgroundColor !== 'transparent';
}

const curveCache = new WeakMap();

/**
 * Points along the drawn path (relative to x/y). Curved lines are sampled
 * along the same Catmull-Rom spline the renderer uses.
 */
export function curvePoints(el) {
  const pts = el.points;
  if (el.type === 'draw' || el.roundness !== 'round' || pts.length < 3) return pts;
  let out = curveCache.get(pts);
  if (out) return out;
  out = [];
  const n = pts.length;
  const get = (i) => pts[Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < n - 1; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    for (let s = 0; s < 10; s++) {
      const t = s / 10, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)));
    }
  }
  out.push(pts[n - 1]);
  curveCache.set(pts, out);
  return out;
}

/**
 * Is the scene point on this element? `threshold` is in scene units.
 * Transparent shapes are only hit near their outline.
 */
export function hitTest(el, point, threshold, { insideCounts = false } = {}) {
  const b = getElementBounds(el);
  if (
    point[0] < b[0] - threshold || point[0] > b[2] + threshold ||
    point[1] < b[1] - threshold || point[1] > b[3] + threshold
  ) return false;

  if (POINT_TYPES.has(el.type)) {
    const pts = curvePoints(el);
    const th = threshold + (el.type === 'draw' ? el.strokeWidth : el.strokeWidth / 2);
    if (pts.length === 1) return distance(point, [el.x + pts[0][0], el.y + pts[0][1]]) <= th;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = [el.x + pts[i][0], el.y + pts[i][1]];
      const c = [el.x + pts[i + 1][0], el.y + pts[i + 1][1]];
      if (distToSegment(point, a, c) <= th) return true;
    }
    return false;
  }
  if (el.type === 'text' || el.type === 'image') {
    const [lx, ly] = toLocal(el, point[0], point[1]);
    return lx >= el.x - threshold && lx <= el.x + el.width + threshold &&
      ly >= el.y - threshold && ly <= el.y + el.height + threshold;
  }
  const poly = getOutlinePolygon(el);
  if ((insideCounts || isFilled(el)) && pointInPolygon(point, poly)) return true;
  return distToPolygon(point, poly) <= threshold + el.strokeWidth / 2;
}

/** Distance from a point to the outline of a closed element (0 when inside). */
export function distanceToShape(el, point) {
  const poly = getOutlinePolygon(el);
  if (pointInPolygon(point, poly)) return 0;
  return distToPolygon(point, poly);
}

export function isPointInsideShape(el, point) {
  return pointInPolygon(point, getOutlinePolygon(el));
}

/** First intersection of segment a→b with polygon edges, closest to a. */
export function segmentPolygonIntersection(a, b, poly) {
  let best = null, bestT = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const r = [b[0] - a[0], b[1] - a[1]];
    const s = [q[0] - p[0], q[1] - p[1]];
    const den = r[0] * s[1] - r[1] * s[0];
    if (Math.abs(den) < 1e-9) continue;
    const t = ((p[0] - a[0]) * s[1] - (p[1] - a[1]) * s[0]) / den;
    const u = ((p[0] - a[0]) * r[1] - (p[1] - a[1]) * r[0]) / den;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1 && t < bestT) {
      bestT = t;
      best = [a[0] + t * r[0], a[1] + t * r[1]];
    }
  }
  return best;
}

export function snapAngle(from, to, stepDeg = 15) {
  const dx = to[0] - from[0], dy = to[1] - from[1];
  const len = Math.hypot(dx, dy);
  const step = (stepDeg * Math.PI) / 180;
  const a = Math.round(Math.atan2(dy, dx) / step) * step;
  return [from[0] + Math.cos(a) * len, from[1] + Math.sin(a) * len];
}

/** Elements fully inside a selection rectangle. */
export function isInsideRect(el, rect) {
  const [x1, y1, x2, y2] = getCommonBounds([el]);
  return x1 >= rect[0] && y1 >= rect[1] && x2 <= rect[2] && y2 <= rect[3];
}
