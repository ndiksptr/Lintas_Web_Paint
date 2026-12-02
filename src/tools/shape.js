// Rectangle, diamond and ellipse tools. Shift keeps proportions (F-31),
// Alt draws from the center.

import { getState, setState } from '../scene/store.js';
import { newElement, mutate, itemPropsFor } from '../scene/elements.js';
import { afterCreate } from '../scene/actions.js';
import { commit } from '../scene/history.js';
import { replaceElement } from './util.js';

export function startShape(type, p) {
  const s = getState();
  const before = s.elements;
  let el = newElement(type, { ...itemPropsFor(type, s.currentItem), x: p[0], y: p[1] });
  setState({ elements: [...before, el], selectedIds: {} });

  return {
    move(q, ev) {
      let w = q[0] - p[0];
      let h = q[1] - p[1];
      if (ev.shiftKey) {
        const m = Math.max(Math.abs(w), Math.abs(h));
        w = (Math.sign(w) || 1) * m;
        h = (Math.sign(h) || 1) * m;
      }
      let changes;
      if (ev.altKey) {
        changes = { x: p[0] - Math.abs(w), y: p[1] - Math.abs(h), width: Math.abs(w) * 2, height: Math.abs(h) * 2 };
      } else {
        changes = { x: Math.min(p[0], p[0] + w), y: Math.min(p[1], p[1] + h), width: Math.abs(w), height: Math.abs(h) };
      }
      el = mutate(el, changes);
      replaceElement(el);
    },
    up() {
      const zoom = getState().appState.zoom;
      if (el.width * zoom < 3 && el.height * zoom < 3) {
        setState({ elements: before });
        return;
      }
      setState({ selectedIds: { [el.id]: true } });
      afterCreate();
      commit();
    },
    cancel() {
      setState({ elements: before });
    },
  };
}
