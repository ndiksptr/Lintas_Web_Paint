// Transform handles, resizing (F-66) and rotation (F-67).

import { POINT_TYPES, LINEAR_TYPES, absolutePoints, mutate, withAbsolutePoints } from './elements.js';
import { getElementBox, getCommonBounds, rotatePoint } from './geometry.js';
import { fontString, measureText } from './text.js';

export const HANDLE_SIZE = 9; // screen px
const ROTATION_OFFSET = 22; // screen px above the box

/** Elements that the user transforms directly (bound text follows its container). */
export function transformTargets(selected) {
  return selected.filter((e) => !e.containerId);
}

/** Linear elements with two points are edited through their end points instead. */
export function usesPointHandles(selected) {
  return selected.length === 1 && LINEAR_TYPES.has(selected[0].type) && selected[0].points.length === 2;
}

/**
 * Frame used for handles: { x1, y1, x2, y2, angle } (unrotated box + rotation
 * around its center).
 */
export function getTransformFrame(selected) {
  const targets = transformTargets(selected);
  if (!targets.length || usesPointHandles(targets)) return null;
  if (targets.length === 1) {
    const [x1, y1, x2, y2] = getElementBox(targets[0]);
    return { x1, y1, x2, y2, angle: targets[0].angle || 0, single: targets[0] };
  }
  const [x1, y1, x2, y2] = getCommonBounds(targets);
  return { x1, y1, x2, y2, angle: 0, single: null };
}

/** Handle positions in scene coordinates. */
export function getHandles(frame, zoom) {
  if (!frame) return [];
  const pad = 4 / zoom;
  const x1 = frame.x1 - pad, y1 = frame.y1 - pad, x2 = frame.x2 + pad, y2 = frame.y2 + pad;
  const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
  const w = (x2 - x1) * zoom, h = (y2 - y1) * zoom;
  const list = [
    ['nw', x1, y1], ['ne', x2, y1], ['se', x2, y2], ['sw', x1, y2],
  ];
  const isText = frame.single && frame.single.type === 'text';
  if (!isText) {
    if (w > HANDLE_SIZE * 4) list.push(['n', cx, y1], ['s', cx, y2]);
    if (h > HANDLE_SIZE * 4) list.push(['e', x2, cy], ['w', x1, cy]);
  }
  list.push(['rotation', cx, y1 - ROTATION_OFFSET / zoom]);
  return list.map(([type, x, y]) => {
    const [rx, ry] = rotatePoint(x, y, cx, cy, frame.angle);
    return { type, x: rx, y: ry };
  });
}

export function hitHandle(handles, point, zoom) {
  const r = (HANDLE_SIZE / 2 + 4) / zoom;
  for (const h of handles) {
    if (Math.abs(point[0] - h.x) <= r && Math.abs(point[1] - h.y) <= r) return h.type;
  }
  return null;
}

export function cursorForHandle(type, angle = 0) {
  if (type === 'rotation') return 'grab';
  const dirs = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];
  const cursors = ['ns-resize', 'nesw-resize', 'ew-resize', 'nwse-resize'];
  let i = dirs.indexOf(type);
  i = (i + Math.round(angle / (Math.PI / 4)) + 800) % 8;
  return cursors[i % 4];
}

/**
 * Compute the new (unrotated, local) box edges for a resize.
 * Returns [nx1, ny1, nx2, ny2] which may be "flipped" (x2 < x1).
 */
function resizeEdges(box, handle, local, { keepRatio, fromCenter }) {
  const [x1, y1, x2, y2] = box;
  const w0 = x2 - x1 || 1, h0 = y2 - y1 || 1;
  let nx1 = x1, ny1 = y1, nx2 = x2, ny2 = y2;
  if (handle.includes('w')) nx1 = local[0];
  if (handle.includes('e')) nx2 = local[0];
  if (handle.includes('n')) ny1 = local[1];
  if (handle.includes('s')) ny2 = local[1];
  if (fromCenter) {
    const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
    if (handle.includes('w')) nx2 = 2 * cx - nx1;
    if (handle.includes('e')) nx1 = 2 * cx - nx2;
    if (handle.includes('n')) ny2 = 2 * cy - ny1;
    if (handle.includes('s')) ny1 = 2 * cy - ny2;
  }
  if (keepRatio) {
    const sx = (nx2 - nx1) / w0, sy = (ny2 - ny1) / h0;
    const corner = handle.length === 2;
    let s;
    if (corner) s = Math.abs(sx) > Math.abs(sy) ? sx : sy;
    else s = handle === 'n' || handle === 's' ? sy : sx;
    // keep the sign of each axis so flipping still works
    const signX = corner ? Math.sign(sx) || 1 : 1;
    const signY = corner ? Math.sign(sy) || 1 : 1;
    const nw = w0 * Math.abs(s) * signX, nh = h0 * Math.abs(s) * signY;
    const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
    if (corner) {
      if (fromCenter) {
        nx1 = cx - nw / 2; nx2 = cx + nw / 2; ny1 = cy - nh / 2; ny2 = cy + nh / 2;
      } else {
        if (handle.includes('w')) nx1 = nx2 - nw; else nx2 = nx1 + nw;
        if (handle.includes('n')) ny1 = ny2 - nh; else ny2 = ny1 + nh;
      }
    } else if (handle === 'n' || handle === 's') {
      nx1 = cx - nw / 2; nx2 = cx + nw / 2;
    } else {
      ny1 = cy - nh / 2; ny2 = cy + nh / 2;
    }
  }
  return [nx1, ny1, nx2, ny2];
}

function scaledPoints(el, box, edges) {
  const [x1, y1, x2, y2] = box;
  const [nx1, ny1, nx2, ny2] = edges;
  const sx = x2 - x1 ? (nx2 - nx1) / (x2 - x1) : 1;
  const sy = y2 - y1 ? (ny2 - ny1) / (y2 - y1) : 1;
  return absolutePoints(el).map(([x, y]) => [nx1 + (x - x1) * sx, ny1 + (y - y1) * sy]);
}

/** Resize a single element from its initial state `el0`. */
export function resizeSingle(el0, handle, pointer, opts) {
  const box = getElementBox(el0);
  const cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2;
  const angle = el0.angle || 0;
  const local = rotatePoint(pointer[0], pointer[1], cx, cy, -angle);
  const keepRatio = el0.type === 'text' || (el0.type === 'image' ? !opts.keepRatio : opts.keepRatio);
  let edges = resizeEdges(box, handle, local, { ...opts, keepRatio });

  if (POINT_TYPES.has(el0.type)) {
    const pts = scaledPoints(el0, box, edges);
    return withAbsolutePoints(el0, pts);
  }

  let [nx1, ny1, nx2, ny2] = edges;
  let w = Math.abs(nx2 - nx1), h = Math.abs(ny2 - ny1);
  const minSize = 1;
  w = Math.max(minSize, w);
  h = Math.max(minSize, h);
  const lcx = (nx1 + nx2) / 2, lcy = (ny1 + ny2) / 2;
  const [wcx, wcy] = rotatePoint(lcx, lcy, cx, cy, angle);
  const changes = { x: wcx - w / 2, y: wcy - h / 2, width: w, height: h };

  if (el0.type === 'text') {
    const scale = h / (box[3] - box[1] || 1);
    const fontSize = Math.max(4, el0.fontSize * scale);
    const m = measureText(el0.text, fontString({ ...el0, fontSize }), fontSize);
    // keep the fixed corner in place
    const [ax, ay] = anchorFor(handle, [nx1, ny1, nx2, ny2]);
    const lx = handle.includes('w') ? ax - m.width : ax;
    const ly = handle.includes('n') ? ay - m.height : ay;
    const [ncx, ncy] = rotatePoint(lx + m.width / 2, ly + m.height / 2, cx, cy, angle);
    return mutate(el0, { fontSize, width: m.width, height: m.height, x: ncx - m.width / 2, y: ncy - m.height / 2 });
  }
  return mutate(el0, changes);
}

function anchorFor(handle, [x1, y1, x2, y2]) {
  return [handle.includes('w') ? Math.max(x1, x2) : Math.min(x1, x2), handle.includes('n') ? Math.max(y1, y2) : Math.min(y1, y2)];
}

/** Resize several elements together inside their common box. */
export function resizeMany(els0, handle, pointer, opts) {
  const box = getCommonBounds(els0);
  const edges = resizeEdges(box, handle, pointer, opts);
  const [x1, y1, x2, y2] = box;
  const [nx1, ny1, nx2, ny2] = edges;
  const sx = x2 - x1 ? (nx2 - nx1) / (x2 - x1) : 1;
  const sy = y2 - y1 ? (ny2 - ny1) / (y2 - y1) : 1;
  const map = (x, y) => [nx1 + (x - x1) * sx, ny1 + (y - y1) * sy];
  return els0.map((el) => {
    if (POINT_TYPES.has(el.type)) {
      return withAbsolutePoints(el, absolutePoints(el).map(([x, y]) => map(x, y)));
    }
    const b = getElementBox(el);
    const [ccx, ccy] = map((b[0] + b[2]) / 2, (b[1] + b[3]) / 2);
    if (el.type === 'text') {
      const s = Math.min(Math.abs(sx), Math.abs(sy));
      const fontSize = Math.max(4, el.fontSize * s);
      const m = measureText(el.text, fontString({ ...el, fontSize }), fontSize);
      return mutate(el, { fontSize, width: m.width, height: m.height, x: ccx - m.width / 2, y: ccy - m.height / 2 });
    }
    const w = Math.max(1, el.width * Math.abs(sx));
    const h = Math.max(1, el.height * Math.abs(sy));
    return mutate(el, { x: ccx - w / 2, y: ccy - h / 2, width: w, height: h });
  });
}

/** Rotate elements around a center by `delta` radians. */
export function rotateElements(els0, center, delta) {
  return els0.map((el) => {
    if (POINT_TYPES.has(el.type)) {
      // bake the rotation into the points, angle stays 0
      const pts = absolutePoints(el).map(([x, y]) => rotatePoint(x, y, center[0], center[1], delta));
      return withAbsolutePoints(el, pts);
    }
    const b = getElementBox(el);
    const [ncx, ncy] = rotatePoint((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, center[0], center[1], delta);
    let angle = ((el.angle || 0) + delta) % (Math.PI * 2);
    if (angle < 0) angle += Math.PI * 2;
    return mutate(el, { x: ncx - el.width / 2, y: ncy - el.height / 2, angle });
  });
}
