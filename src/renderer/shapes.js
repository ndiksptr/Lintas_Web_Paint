// Builds the sketch geometry ("drawable") for an element and caches it.
// A drawable is a list of sets, each one stroked or filled with either the
// element's stroke colour or its background colour. Coordinates are local to
// the element (0,0 = element x/y), so moving an element reuses the cache.

import {
  polygonOps, polygonOutline, ellipseOps, ellipsePoints, splineOps,
  linearOps, curveOps, hachureOps, polygonFillOps,
} from './sketch.js';
import { freedrawOps } from './freedraw.js';
import { opsToPath2D } from './path.js';
import { diamondVertices } from '../scene/geometry.js';

function rectRadius(el) {
  if (el.roundness !== 'round') return 0;
  return Math.min(32, 0.25 * Math.min(el.width, el.height));
}

function diamondRadius(el) {
  if (el.roundness !== 'round') return 0;
  return Math.min(24, 0.15 * Math.min(el.width, el.height));
}

function fillSets(el, polygon, solidOps) {
  if (!el.backgroundColor || el.backgroundColor === 'transparent' || el.fillStyle === 'none') return [];
  if (el.fillStyle === 'solid') return [{ kind: 'fill', color: 'bg', ops: solidOps || polygonFillOps(polygon) }];
  const gap = Math.max(5, el.strokeWidth * 4);
  return [{
    kind: 'stroke',
    color: 'bg',
    width: Math.max(1, el.strokeWidth / 2),
    ops: hachureOps(polygon, {
      gap,
      roughness: el.roughness,
      seed: el.seed,
      cross: el.fillStyle === 'cross-hatch',
    }),
  }];
}

function arrowheadSets(type, tip, from, el, totalLength) {
  if (!type) return [];
  const dx = tip[0] - from[0], dy = tip[1] - from[1];
  const len = Math.hypot(dx, dy);
  if (!len) return [];
  const ux = dx / len, uy = dy / len;
  const size = Math.min(14 + el.strokeWidth * 3, totalLength * 0.45);
  const o = { roughness: el.roughness * 0.6, seed: el.seed + 3 };
  const side = (a) => {
    const c = Math.cos(a), s = Math.sin(a);
    // rotate the backwards direction by +-a
    const bx = -ux, by = -uy;
    return [tip[0] + (bx * c - by * s) * size, tip[1] + (bx * s + by * c) * size];
  };
  if (type === 'arrow') {
    return [{ kind: 'stroke', color: 'stroke', width: el.strokeWidth, ops: linearOps([side(0.45), tip, side(-0.45)], o) }];
  }
  if (type === 'triangle') {
    const pts = [tip, side(0.4), side(-0.4)];
    return [
      { kind: 'fill', color: 'stroke', ops: polygonFillOps(pts) },
      { kind: 'stroke', color: 'stroke', width: el.strokeWidth, ops: polygonOps(pts, 0, { ...o, multi: false }) },
    ];
  }
  if (type === 'dot') {
    const r = Math.max(3, size * 0.25);
    const c = [tip[0] - ux * r, tip[1] - uy * r];
    return [{ kind: 'fill', color: 'stroke', ops: splineOps(ellipsePoints(c[0], c[1], r, r, 12), [], true) }];
  }
  if (type === 'bar') {
    const h = size * 0.5;
    return [{
      kind: 'stroke', color: 'stroke', width: el.strokeWidth,
      ops: linearOps([[tip[0] - uy * h, tip[1] + ux * h], [tip[0] + uy * h, tip[1] - ux * h]], o),
    }];
  }
  return [];
}

export function generateDrawable(el) {
  const sets = [];
  const dashed = el.strokeStyle !== 'solid';
  const o = { roughness: el.roughness, seed: el.seed, multi: !dashed };
  const stroke = (ops) => ({ kind: 'stroke', color: 'stroke', width: el.strokeWidth, dash: true, ops });

  switch (el.type) {
    case 'rectangle': {
      const verts = [[0, 0], [el.width, 0], [el.width, el.height], [0, el.height]];
      const radius = rectRadius(el);
      sets.push(...fillSets(el, polygonOutline(verts, radius)));
      sets.push(stroke(polygonOps(verts, radius, o)));
      break;
    }
    case 'diamond': {
      const verts = diamondVertices(0, 0, el.width, el.height);
      const radius = diamondRadius(el);
      sets.push(...fillSets(el, polygonOutline(verts, radius)));
      sets.push(stroke(polygonOps(verts, radius, o)));
      break;
    }
    case 'ellipse': {
      const cx = el.width / 2, cy = el.height / 2;
      const pts = ellipsePoints(cx, cy, el.width / 2, el.height / 2, 40);
      sets.push(...fillSets(el, pts, splineOps(pts, [], true)));
      sets.push(stroke(ellipseOps(cx, cy, el.width / 2, el.height / 2, o)));
      break;
    }
    case 'line':
    case 'arrow': {
      const pts = el.points;
      if (pts.length < 2) break;
      const curved = el.roundness === 'round' && pts.length > 2;
      sets.push(stroke(curved ? curveOps(pts, o) : linearOps(pts, o)));
      if (el.type === 'arrow') {
        let total = 0;
        for (let i = 0; i < pts.length - 1; i++) total += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
        const n = pts.length;
        sets.push(...arrowheadSets(el.endArrowhead, pts[n - 1], pts[n - 2], el, total));
        sets.push(...arrowheadSets(el.startArrowhead, pts[0], pts[1], el, total));
      }
      break;
    }
    case 'draw': {
      sets.push({ kind: 'fill', color: 'stroke', ops: freedrawOps(el.points, el.pressures, el.strokeWidth) });
      break;
    }
  }
  return { sets };
}

// Cache keyed by element id; regenerated only when shape-affecting fields change.
const cache = new Map();
const DEPS = [
  'type', 'width', 'height', 'seed', 'roughness', 'strokeWidth', 'strokeStyle',
  'fillStyle', 'roundness', 'startArrowhead', 'endArrowhead', 'points', 'pressures',
];

export function getDrawable(el) {
  const hit = cache.get(el.id);
  const bgOn = el.backgroundColor !== 'transparent';
  if (hit && hit.bgOn === bgOn && DEPS.every((k) => hit.el[k] === el[k])) {
    hit.el = el;
    return hit.drawable;
  }
  const drawable = generateDrawable(el);
  cache.set(el.id, { el, bgOn, drawable });
  return drawable;
}

export function pathFor(set) {
  if (!set.path) set.path = opsToPath2D(set.ops);
  return set.path;
}

export function dashFor(el) {
  if (el.strokeStyle === 'dashed') return [8, 8 + el.strokeWidth];
  if (el.strokeStyle === 'dotted') return [1.5, 6 + el.strokeWidth];
  return [];
}

/** Drop cache entries for elements that no longer exist. */
export function pruneDrawableCache(elements) {
  if (cache.size < elements.length * 2 + 200) return;
  const ids = new Set(elements.map((e) => e.id));
  for (const id of cache.keys()) if (!ids.has(id)) cache.delete(id);
}
