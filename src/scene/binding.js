// Arrow binding (F-82, F-83) and text inside shapes / arrow labels (F-72, F-84).
//
// A binding stores the target element id and a "focus" point in the target's
// unrotated box (0..1 on each axis). The arrow end is drawn where the line
// toward that focus point crosses the target's outline, minus a small gap.

import { LINEAR_TYPES, absolutePoints, mutate, withAbsolutePoints } from './elements.js';
import {
  getCenter, getElementBox, getOutlinePolygon, isPointInsideShape,
  distanceToShape, rotatePoint, segmentPolygonIntersection, toLocal, curvePoints,
} from './geometry.js';
import { fontString, getTextLines, measureLine, LINE_HEIGHT, containerTextHeight, BOUND_TEXT_PADDING } from './text.js';

export const BIND_GAP = 6;

export function isBindable(el) {
  if (!el || el.isDeleted) return false;
  if (el.type === 'text') return !el.containerId;
  return el.type === 'rectangle' || el.type === 'diamond' || el.type === 'ellipse' || el.type === 'image';
}

/** Top-most bindable element close to the point. */
export function findBindTarget(elements, point, zoom, excludeIds = null) {
  const threshold = 14 / zoom;
  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    if (!isBindable(el) || (excludeIds && excludeIds.has(el.id))) continue;
    if (distanceToShape(el, point) <= threshold) return el;
  }
  return null;
}

export function computeFocus(target, point) {
  const [x1, y1, x2, y2] = getElementBox(target);
  const w = x2 - x1 || 1, h = y2 - y1 || 1;
  const center = getCenter(target);
  let p = point;
  if (!isPointInsideShape(target, p)) {
    // pull the point onto (just inside) the outline
    const hit = segmentPolygonIntersection(center, p, getOutlinePolygon(target));
    if (hit) p = [center[0] + (hit[0] - center[0]) * 0.96, center[1] + (hit[1] - center[1]) * 0.96];
  }
  const [lx, ly] = toLocal(target, p[0], p[1]);
  let fx = Math.min(1, Math.max(0, (lx - x1) / w));
  let fy = Math.min(1, Math.max(0, (ly - y1) / h));
  // snap to the center when close, which gives tidy diagrams
  if (Math.abs(fx - 0.5) < 0.15 && Math.abs(fy - 0.5) < 0.15) {
    fx = 0.5;
    fy = 0.5;
  }
  return [fx, fy];
}

export function makeBinding(target, point) {
  return { elementId: target.id, focus: computeFocus(target, point), gap: BIND_GAP };
}

export function focusPoint(target, binding) {
  const [x1, y1, x2, y2] = getElementBox(target);
  const f = binding.focus || [0.5, 0.5];
  const px = x1 + (x2 - x1) * f[0];
  const py = y1 + (y2 - y1) * f[1];
  if (!target.angle) return [px, py];
  return rotatePoint(px, py, (x1 + x2) / 2, (y1 + y2) / 2, target.angle);
}

function boundEndpoint(target, binding, adjacent) {
  const fp = focusPoint(target, binding);
  if (isPointInsideShape(target, adjacent)) return fp;
  const hit = segmentPolygonIntersection(adjacent, fp, getOutlinePolygon(target));
  if (!hit) return fp;
  const dx = adjacent[0] - hit[0], dy = adjacent[1] - hit[1];
  const len = Math.hypot(dx, dy) || 1;
  const gap = Math.min(binding.gap ?? BIND_GAP, len / 2);
  return [hit[0] + (dx / len) * gap, hit[1] + (dy / len) * gap];
}

/** Recompute the bound ends of an arrow. */
export function updateArrowEnds(arrow, byId) {
  const start = arrow.startBinding && byId.get(arrow.startBinding.elementId);
  const end = arrow.endBinding && byId.get(arrow.endBinding.elementId);
  const validStart = start && !start.isDeleted ? start : null;
  const validEnd = end && !end.isDeleted ? end : null;
  if (!validStart && !validEnd) {
    if (arrow.startBinding || arrow.endBinding) {
      return mutate(arrow, { startBinding: null, endBinding: null });
    }
    return arrow;
  }
  const pts = absolutePoints(arrow);
  const n = pts.length;
  if (n < 2) return arrow;
  // with two points, aim each end at the other end's focus point
  const startAdj = n === 2 && validEnd ? focusPoint(validEnd, arrow.endBinding) : pts[1];
  const endAdj = n === 2 && validStart ? focusPoint(validStart, arrow.startBinding) : pts[n - 2];
  if (validStart) pts[0] = boundEndpoint(validStart, arrow.startBinding, startAdj);
  if (validEnd) pts[n - 1] = boundEndpoint(validEnd, arrow.endBinding, endAdj);
  return withAbsolutePoints(arrow, pts, {
    startBinding: validStart ? arrow.startBinding : null,
    endBinding: validEnd ? arrow.endBinding : null,
  });
}

/** Middle point along a polyline, used to place arrow labels. */
export function polylineMidpoint(pts) {
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) total += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
  let half = total / 2;
  for (let i = 0; i < pts.length - 1; i++) {
    const seg = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    if (half <= seg && seg > 0) {
      const t = half / seg;
      return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t];
    }
    half -= seg;
  }
  return pts[0];
}

/** Position and size a text element that lives inside a container. */
export function layoutBoundText(text, container) {
  const lines = getTextLines(text, container);
  const font = fontString(text);
  let width = 0;
  for (const l of lines) width = Math.max(width, measureLine(l, font));
  width = Math.ceil(width);
  const height = Math.ceil(lines.length * text.fontSize * LINE_HEIGHT);
  let cx, cy, angle = 0;
  if (LINEAR_TYPES.has(container.type)) {
    [cx, cy] = polylineMidpoint(curvePoints(container).map(([x, y]) => [container.x + x, container.y + y]));
  } else {
    [cx, cy] = getCenter(container);
    angle = container.angle;
  }
  const x = cx - width / 2, y = cy - height / 2;
  if (text.x === x && text.y === y && text.width === width && text.height === height && text.angle === angle) {
    return text;
  }
  return mutate(text, { x, y, width, height, angle });
}

/** Grow a container so its text fits (only ever grows). */
export function fitContainerToText(container, text) {
  if (LINEAR_TYPES.has(container.type)) return container;
  const lines = getTextLines(text, container);
  const needed = lines.length * text.fontSize * LINE_HEIGHT;
  const available = containerTextHeight(container);
  if (needed <= available) return container;
  const factor = container.type === 'rectangle' ? 1 : 1 / 0.707;
  const extra = (needed - available) * (container.type === 'diamond' ? 2 : factor);
  return mutate(container, { height: container.height + extra + (container.type === 'rectangle' ? 0 : BOUND_TEXT_PADDING) });
}

export function getBoundText(elements, containerId) {
  return elements.find((e) => e.containerId === containerId && !e.isDeleted) || null;
}

/**
 * After some elements changed, update everything that depends on them:
 * arrows bound to them and text living inside them.
 */
export function syncDependents(elements, changedIds) {
  const changed = changedIds instanceof Set ? new Set(changedIds) : new Set(changedIds);
  if (!changed.size) return elements;
  const byId = new Map(elements.map((e) => [e.id, e]));
  let result = elements;
  let copied = false;
  const replace = (i, el) => {
    if (!copied) {
      result = elements.slice();
      copied = true;
    }
    result[i] = el;
    byId.set(el.id, el);
  };

  for (let i = 0; i < result.length; i++) {
    const el = result[i];
    if (el.type !== 'arrow') continue;
    const hit =
      changed.has(el.id) ||
      (el.startBinding && changed.has(el.startBinding.elementId)) ||
      (el.endBinding && changed.has(el.endBinding.elementId));
    if (!hit || (!el.startBinding && !el.endBinding)) continue;
    const next = updateArrowEnds(el, byId);
    if (next !== el) {
      replace(i, next);
      changed.add(el.id);
    }
  }
  for (let i = 0; i < result.length; i++) {
    const el = result[i];
    if (!el.containerId || !(changed.has(el.containerId) || changed.has(el.id))) continue;
    const container = byId.get(el.containerId);
    if (!container) continue;
    const next = layoutBoundText(el, container);
    if (next !== el) replace(i, next);
  }
  return result;
}
