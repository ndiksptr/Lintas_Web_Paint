import { getState, setState } from '../scene/store.js';

/** Replace one element (matched by id) in the store. */
export function replaceElement(el) {
  const elements = getState().elements;
  const i = elements.findIndex((e) => e.id === el.id);
  if (i < 0) return;
  const next = elements.slice();
  next[i] = el;
  setState({ elements: next });
}

export function findElement(id) {
  return getState().elements.find((e) => e.id === id) || null;
}

/** Index of the first point within `radius` of p, or -1. */
export function nearestPoint(points, p, radius) {
  let best = -1, bestD = radius;
  points.forEach((q, i) => {
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (d <= bestD) {
      best = i;
      bestD = d;
    }
  });
  return best;
}
