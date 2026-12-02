// Arrow and line tools (F-80, F-82).
// Drag to draw a straight arrow. Or click to start a multi-point line: each
// click adds a point, clicking the last point again, Enter or Esc finishes.

import { getState, setState } from '../scene/store.js';
import { newElement, itemPropsFor, absolutePoints, withAbsolutePoints } from '../scene/elements.js';
import { findBindTarget, makeBinding, syncDependents } from '../scene/binding.js';
import { snapAngle } from '../scene/geometry.js';
import { transient } from '../scene/transient.js';
import { afterCreate } from '../scene/actions.js';
import { commit } from '../scene/history.js';
import { replaceElement, findElement } from './util.js';

let draft = null; // { id, before, startBinding, multi }

export function isDrafting() {
  return !!draft;
}

function updateTarget(el, point) {
  if (el.type !== 'arrow') return;
  const s = getState();
  const t = findBindTarget(s.elements, point, s.appState.zoom, new Set([el.id]));
  transient.bindTarget = t ? t.id : null;
}

function setLastPoint(q, ev) {
  const el = findElement(draft.id);
  if (!el) return;
  const pts = absolutePoints(el);
  const n = pts.length;
  const target = ev && ev.shiftKey ? snapAngle(pts[n - 2], q) : q;
  pts[n - 1] = target;
  updateTarget(el, target);
  replaceElement(withAbsolutePoints(el, pts));
}

export function startLinear(type, p, ev) {
  if (draft) return multiPointClick(p, ev);
  const s = getState();
  const zoom = s.appState.zoom;
  const startTarget = type === 'arrow' ? findBindTarget(s.elements, p, zoom) : null;
  const el = newElement(type, {
    ...itemPropsFor(type, s.currentItem),
    x: p[0],
    y: p[1],
    points: [[0, 0], [0, 0]],
  });
  draft = {
    id: el.id,
    before: s.elements,
    startBinding: startTarget ? makeBinding(startTarget, p) : null,
    multi: false,
  };
  setState({ elements: [...s.elements, el], selectedIds: {} });

  return {
    move(q, ev) {
      setLastPoint(q, ev);
    },
    up() {
      const cur = findElement(draft.id);
      const pts = absolutePoints(cur);
      const len = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]) * getState().appState.zoom;
      if (len >= 8) finishLinear();
      else {
        draft.multi = true;
        setState({ multiPointActive: true });
      }
    },
    cancel: cancelLinear,
  };
}

function multiPointClick(p, ev) {
  const el = findElement(draft.id);
  if (!el) {
    draft = null;
    return null;
  }
  const zoom = getState().appState.zoom;
  const pts = absolutePoints(el);
  const prevFixed = pts[pts.length - 2];
  if (Math.hypot(p[0] - prevFixed[0], p[1] - prevFixed[1]) * zoom < 8) {
    finishLinear();
    return null;
  }
  // fix the floating point here and add a new floating one
  // (on touch screens there is no hover, so place it at the tap position)
  const fixed = ev && ev.shiftKey ? snapAngle(prevFixed, p) : p;
  pts[pts.length - 1] = fixed;
  pts.push([...fixed]);
  replaceElement(withAbsolutePoints(el, pts));
  return {
    move(q, ev) {
      setLastPoint(q, ev);
    },
    up() {},
    cancel: cancelLinear,
  };
}

/** Pointer moved while in multi-point mode: the last point follows. */
export function multiPointHover(q, ev) {
  if (draft && draft.multi) setLastPoint(q, ev);
}

export function finishLinear() {
  if (!draft) return;
  const d = draft;
  draft = null;
  let el = findElement(d.id);
  transient.bindTarget = null;
  setState({ multiPointActive: false });
  if (!el) return;
  let pts = absolutePoints(el);
  if (d.multi && pts.length > 2) pts = pts.slice(0, -1); // drop the floating point
  const s = getState();
  const zoom = s.appState.zoom;
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) total += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
  if (pts.length < 2 || total * zoom < 4) {
    setState({ elements: d.before });
    return;
  }
  let startBinding = null, endBinding = null;
  if (el.type === 'arrow') {
    if (d.startBinding && s.elements.some((e) => e.id === d.startBinding.elementId)) startBinding = d.startBinding;
    const endTarget = findBindTarget(s.elements, pts[pts.length - 1], zoom, new Set([el.id]));
    if (endTarget && !(startBinding && startBinding.elementId === endTarget.id && pts.length === 2)) {
      endBinding = makeBinding(endTarget, pts[pts.length - 1]);
    }
  }
  el = withAbsolutePoints(el, pts, { startBinding, endBinding });
  let elements = s.elements.map((e) => (e.id === el.id ? el : e));
  elements = syncDependents(elements, [el.id]);
  setState({ elements, selectedIds: { [el.id]: true } });
  afterCreate();
  commit();
}

export function cancelLinear() {
  if (!draft) return;
  setState({ elements: draft.before, multiPointActive: false });
  draft = null;
  transient.bindTarget = null;
}
