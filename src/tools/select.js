// Selection tool: click / shift-click / box select (F-60..F-62), move with
// snap guides (F-64, F-73), resize (F-66), rotate (F-67), edit line points
// (F-81) and double-click to edit text (F-71, F-72, F-84).

import { getState, setState, getSelectedElements, selectionMap } from '../scene/store.js';
import { mutate, absolutePoints, withAbsolutePoints, LINEAR_TYPES, SHAPE_TYPES } from '../scene/elements.js';
import {
  hitTest, getCommonBounds, isInsideRect, snapAngle, getElementBounds, boundsIntersect,
} from '../scene/geometry.js';
import { selectionForClick, withBoundText, expandSelection } from '../scene/ops.js';
import { syncDependents, findBindTarget, makeBinding } from '../scene/binding.js';
import {
  getTransformFrame, getHandles, hitHandle, transformTargets, usesPointHandles,
  resizeSingle, resizeMany, rotateElements,
} from '../scene/transform.js';
import { transient } from '../scene/transient.js';
import { commit } from '../scene/history.js';
import { editTextOf, createTextAt } from '../scene/actions.js';
import { linearHandlePoints } from '../renderer/overlay.js';
import { nearestPoint } from './util.js';

/** Top-most element under the point. */
export function hitAt(p, { insideAll = false } = {}) {
  const s = getState();
  const th = 6 / s.appState.zoom;
  for (let i = s.elements.length - 1; i >= 0; i--) {
    const el = s.elements[i];
    const selected = s.selectedIds[el.id] || (el.containerId && s.selectedIds[el.containerId]);
    if (hitTest(el, p, th, { insideCounts: insideAll || !!selected })) return el;
  }
  return null;
}

export function startSelection(p, e, { isDouble }) {
  const s = getState();
  const zoom = s.appState.zoom;
  const selected = getSelectedElements(s);
  const radius = 9 / zoom;

  // 1. line point editor
  if (s.editingLinearId) {
    const el = s.elements.find((x) => x.id === s.editingLinearId);
    if (el) {
      const { pts, mids } = linearHandlePoints(el);
      const idx = nearestPoint(pts, p, radius);
      if (idx >= 0) return startPointDrag(el, idx);
      const mid = nearestPoint(mids, p, radius);
      if (mid >= 0) {
        const np = pts.slice();
        np.splice(mid + 1, 0, mids[mid]);
        const next = withAbsolutePoints(el, np);
        setState({ elements: s.elements.map((x) => (x.id === el.id ? next : x)) });
        return startPointDrag(next, mid + 1);
      }
      if (hitTest(el, p, 6 / zoom)) {
        if (isDouble) {
          editTextOf(el); // label on the line (F-84)
          return null;
        }
        return startMove([el.id], p);
      }
    }
    setState({ editingLinearId: null });
  }

  // 2. end points of a selected two-point line/arrow
  const targets = transformTargets(selected);
  if (usesPointHandles(targets) && !isDouble) {
    const idx = nearestPoint(absolutePoints(targets[0]), p, radius);
    if (idx >= 0) return startPointDrag(targets[0], idx);
  }

  // 3. transform handles
  const frame = getTransformFrame(selected);
  if (frame && !isDouble) {
    const h = hitHandle(getHandles(frame, zoom), p, zoom);
    if (h === 'rotation') return startRotate(targets, frame, p);
    if (h) return startResize(targets, h);
  }

  // 4. double click
  if (isDouble) {
    handleDoubleClick(p);
    return null;
  }

  // 5. clicked an element
  const hit = hitAt(p);
  if (!hit && frame && targets.length > 1 && p[0] >= frame.x1 && p[0] <= frame.x2 && p[1] >= frame.y1 && p[1] <= frame.y2) {
    return startMove(Object.keys(s.selectedIds), p);
  }
  if (hit) {
    const ids = selectionForClick(s.elements, hit);
    if (e.shiftKey) {
      const already = ids.every((id) => s.selectedIds[id]);
      const next = { ...s.selectedIds };
      for (const id of ids) {
        if (already) delete next[id];
        else next[id] = true;
      }
      setState({ selectedIds: next, editingLinearId: null });
      return already ? null : startMove(Object.keys(next), p);
    }
    if (ids.some((id) => s.selectedIds[id])) {
      return startMove(Object.keys(s.selectedIds), p, { clickSelect: ids });
    }
    setState({ selectedIds: selectionMap(ids), editingLinearId: null });
    return startMove(ids, p);
  }

  // 6. empty space: box selection
  if (!e.shiftKey) setState({ selectedIds: {}, editingLinearId: null });
  return startBoxSelect(p, e.shiftKey);
}

function handleDoubleClick(p) {
  const hit = hitAt(p, { insideAll: true });
  if (!hit) {
    createTextAt(p);
    return;
  }
  const s = getState();
  const target = hit.containerId ? s.elements.find((e) => e.id === hit.containerId) || hit : hit;
  if (LINEAR_TYPES.has(target.type)) {
    setState({ editingLinearId: target.id, selectedIds: { [target.id]: true } });
    return;
  }
  if (target.type === 'text' || SHAPE_TYPES.has(target.type)) {
    editTextOf(hit.type === 'text' ? hit : target);
  }
}

/* ---------- move ---------- */

const SNAP_PX = 6;

function snapOffset(box, dx, dy, others, zoom) {
  const th = SNAP_PX / zoom;
  const xs = [box[0], (box[0] + box[2]) / 2, box[2]].map((v) => v + dx);
  const ys = [box[1], (box[1] + box[3]) / 2, box[3]].map((v) => v + dy);
  let bestX = null, bestY = null;
  for (const ob of others) {
    const oxs = [ob[0], (ob[0] + ob[2]) / 2, ob[2]];
    const oys = [ob[1], (ob[1] + ob[3]) / 2, ob[3]];
    for (const a of xs) for (const b of oxs) {
      const d = b - a;
      if (Math.abs(d) < th && (!bestX || Math.abs(d) < Math.abs(bestX.d))) bestX = { d, v: b, ob };
    }
    for (const a of ys) for (const b of oys) {
      const d = b - a;
      if (Math.abs(d) < th && (!bestY || Math.abs(d) < Math.abs(bestY.d))) bestY = { d, v: b, ob };
    }
  }
  const lines = [];
  if (bestX) dx += bestX.d;
  if (bestY) dy += bestY.d;
  const moved = [box[0] + dx, box[1] + dy, box[2] + dx, box[3] + dy];
  if (bestX) {
    lines.push({ x1: bestX.v, y1: Math.min(moved[1], bestX.ob[1]), x2: bestX.v, y2: Math.max(moved[3], bestX.ob[3]) });
  }
  if (bestY) {
    lines.push({ x1: Math.min(moved[0], bestY.ob[0]), y1: bestY.v, x2: Math.max(moved[2], bestY.ob[2]), y2: bestY.v });
  }
  return [dx, dy, lines];
}

function startMove(ids, p, opts = {}) {
  const s = getState();
  const before = s.elements;
  const zoom = s.appState.zoom;
  const moveIds = withBoundText(before, ids);
  const roots = before.filter((e) => moveIds.has(e.id) && !e.containerId);
  const box = getCommonBounds(roots);
  // boxes of other visible elements, for snap guides
  const { width, height } = s.viewport;
  const view = [-s.appState.scrollX, -s.appState.scrollY, -s.appState.scrollX + width / zoom, -s.appState.scrollY + height / zoom];
  const others = [];
  for (const el of before) {
    if (moveIds.has(el.id) || el.containerId) continue;
    if (!boundsIntersect(getElementBounds(el), view)) continue;
    others.push(getCommonBounds([el]));
    if (others.length > 400) break;
  }
  let moved = false;

  return {
    move(q, ev) {
      let dx = q[0] - p[0], dy = q[1] - p[1];
      if (!moved && Math.hypot(dx, dy) * zoom < 3) return;
      moved = true;
      let lines = [];
      if (!ev.ctrlKey && !ev.metaKey && box) [dx, dy, lines] = snapOffset(box, dx, dy, others, zoom);
      transient.snapLines = lines;
      let elements = before.map((e) => {
        if (!moveIds.has(e.id)) return e;
        const changes = { x: e.x + dx, y: e.y + dy };
        // dragging an arrow away from its shape releases the binding
        if (e.startBinding && !moveIds.has(e.startBinding.elementId)) changes.startBinding = null;
        if (e.endBinding && !moveIds.has(e.endBinding.elementId)) changes.endBinding = null;
        return mutate(e, changes);
      });
      elements = syncDependents(elements, moveIds);
      setState({ elements });
    },
    up() {
      transient.snapLines = [];
      if (moved) commit();
      else if (opts.clickSelect) setState({ selectedIds: selectionMap(opts.clickSelect) });
    },
    cancel() {
      transient.snapLines = [];
      setState({ elements: before });
    },
  };
}

/* ---------- box select ---------- */

function startBoxSelect(p, additive) {
  const base = additive ? { ...getState().selectedIds } : {};
  return {
    move(q) {
      const rect = [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])];
      transient.selectionBox = rect;
      const { elements } = getState();
      const ids = elements.filter((el) => !el.containerId && isInsideRect(el, rect)).map((el) => el.id);
      setState({ selectedIds: { ...base, ...selectionMap([...expandSelection(elements, ids)]) } });
    },
    up() {
      transient.selectionBox = null;
    },
    cancel() {
      transient.selectionBox = null;
    },
  };
}

/* ---------- resize / rotate ---------- */

function startResize(targets, handle) {
  const before = getState().elements;
  const ids = new Set(targets.map((t) => t.id));
  return {
    move(q, ev) {
      const opts = { keepRatio: ev.shiftKey, fromCenter: ev.altKey };
      const updated = targets.length === 1 ? [resizeSingle(targets[0], handle, q, opts)] : resizeMany(targets, handle, q, opts);
      const byId = new Map(updated.map((u) => [u.id, u]));
      let elements = before.map((e) => byId.get(e.id) || e);
      elements = syncDependents(elements, ids);
      setState({ elements });
    },
    up() {
      commit();
    },
    cancel() {
      setState({ elements: before });
    },
  };
}

function startRotate(targets, frame, p) {
  const before = getState().elements;
  const ids = new Set(targets.map((t) => t.id));
  const center = [(frame.x1 + frame.x2) / 2, (frame.y1 + frame.y2) / 2];
  const a0 = Math.atan2(p[1] - center[1], p[0] - center[0]);
  const angle0 = targets.length === 1 ? targets[0].angle || 0 : 0;
  const step = Math.PI / 12;
  return {
    move(q, ev) {
      let delta = Math.atan2(q[1] - center[1], q[0] - center[0]) - a0;
      if (ev.shiftKey) delta = Math.round((angle0 + delta) / step) * step - angle0;
      const updated = rotateElements(targets, center, delta);
      const byId = new Map(updated.map((u) => [u.id, u]));
      let elements = before.map((e) => byId.get(e.id) || e);
      elements = syncDependents(elements, ids);
      setState({ elements });
    },
    up() {
      commit();
    },
    cancel() {
      setState({ elements: before });
    },
  };
}

/* ---------- line points ---------- */

function startPointDrag(el0, idx) {
  const before = getState().elements;
  const pts0 = absolutePoints(el0);
  const isStart = idx === 0;
  const isEnd = idx === pts0.length - 1;
  transient.activePointIndex = idx;
  let current = el0;

  const apply = (elements) => {
    elements = syncDependents(elements, [current.id]);
    setState({ elements });
  };

  return {
    move(q, ev) {
      const s = getState();
      let target = q;
      if (ev.shiftKey) target = snapAngle(idx > 0 ? pts0[idx - 1] : pts0[1], q);
      if (el0.type === 'arrow' && (isStart || isEnd)) {
        const t = findBindTarget(s.elements, target, s.appState.zoom, new Set([el0.id]));
        transient.bindTarget = t ? t.id : null;
      }
      const pts = pts0.slice();
      pts[idx] = target;
      const changes = {};
      if (isStart) changes.startBinding = null;
      if (isEnd) changes.endBinding = null;
      current = withAbsolutePoints(el0, pts, changes);
      apply(before.map((e) => (e.id === current.id ? current : e)));
    },
    up() {
      const s = getState();
      if (el0.type === 'arrow' && (isStart || isEnd) && current !== el0) {
        const t = transient.bindTarget && s.elements.find((e) => e.id === transient.bindTarget);
        const pts = absolutePoints(current);
        const binding = t ? makeBinding(t, pts[idx]) : null;
        current = mutate(current, isStart ? { startBinding: binding } : { endBinding: binding });
        apply(s.elements.map((e) => (e.id === current.id ? current : e)));
      }
      transient.bindTarget = null;
      transient.activePointIndex = null;
      commit();
    },
    cancel() {
      transient.bindTarget = null;
      transient.activePointIndex = null;
      setState({ elements: before });
    },
  };
}
