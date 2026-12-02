// Pencil tool (F-24). Uses pen pressure when available.

import { getState, setState } from '../scene/store.js';
import { newElement, itemPropsFor, withAbsolutePoints } from '../scene/elements.js';
import { commit } from '../scene/history.js';
import { replaceElement } from './util.js';

export function startFreedraw(p, e) {
  const s = getState();
  const before = s.elements;
  const usePressure = e.pointerType === 'pen';
  const pts = [p];
  const prs = usePressure ? [e.pressure || 0.5] : null;
  let el = newElement('draw', {
    ...itemPropsFor('draw', s.currentItem),
    x: p[0],
    y: p[1],
    points: [[0, 0]],
    pressures: prs ? [...prs] : null,
  });
  setState({ elements: [...before, el], selectedIds: {} });

  return {
    move(q, ev, _screen, samples) {
      for (const smp of samples || [{ p: q, pressure: ev.pressure }]) {
        const last = pts[pts.length - 1];
        if (Math.abs(last[0] - smp.p[0]) < 0.5 && Math.abs(last[1] - smp.p[1]) < 0.5) continue;
        pts.push(smp.p);
        if (prs) prs.push(smp.pressure || 0.5);
      }
      el = withAbsolutePoints(el, pts, { pressures: prs ? prs.slice() : null });
      replaceElement(el);
    },
    up() {
      commit();
    },
    cancel() {
      setState({ elements: before });
    },
  };
}
