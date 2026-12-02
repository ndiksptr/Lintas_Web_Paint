// Eraser: drag over objects to delete them. Hit objects fade while dragging
// and are removed when the pointer is released.

import { getState, setState } from '../scene/store.js';
import { hitTest } from '../scene/geometry.js';
import { deleteElements, expandSelection } from '../scene/ops.js';
import { transient } from '../scene/transient.js';
import { commit } from '../scene/history.js';
import { requestRender } from '../renderer/scheduler.js';

function collect(point) {
  const s = getState();
  const th = 6 / s.appState.zoom;
  for (let i = s.elements.length - 1; i >= 0; i--) {
    const el = s.elements[i];
    if (!hitTest(el, point, th, { insideCounts: el.type === 'text' || el.type === 'image' })) continue;
    const id = el.containerId || el.id;
    for (const x of expandSelection(s.elements, [id])) transient.eraseIds.add(x);
    for (const e of s.elements) if (e.containerId && transient.eraseIds.has(e.containerId)) transient.eraseIds.add(e.id);
  }
}

export function startEraser(p) {
  transient.eraseIds = new Set();
  transient.eraserTrail = [p];
  let last = p;
  collect(p);
  requestRender();
  return {
    move(q) {
      const zoom = getState().appState.zoom;
      const dist = Math.hypot(q[0] - last[0], q[1] - last[1]);
      const steps = Math.max(1, Math.ceil((dist * zoom) / 4));
      for (let i = 1; i <= steps; i++) {
        collect([last[0] + ((q[0] - last[0]) * i) / steps, last[1] + ((q[1] - last[1]) * i) / steps]);
      }
      last = q;
      transient.eraserTrail.push(q);
      if (transient.eraserTrail.length > 24) transient.eraserTrail.shift();
      requestRender();
    },
    up() {
      const ids = [...transient.eraseIds];
      transient.eraseIds = new Set();
      transient.eraserTrail = [];
      if (ids.length) {
        setState({ elements: deleteElements(getState().elements, ids), selectedIds: {} });
        commit();
      }
      requestRender();
    },
    cancel() {
      transient.eraseIds = new Set();
      transient.eraserTrail = [];
      requestRender();
    },
  };
}
