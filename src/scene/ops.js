// Pure operations on the element list: delete, z-order, groups, duplicate.

import { mutate, cloneElements } from './elements.js';
import { randomId } from '../renderer/rng.js';

/** Selected ids plus everything that must travel with them (groups, bound text). */
export function expandSelection(elements, ids) {
  const set = new Set(ids);
  const groups = new Set();
  for (const el of elements) {
    if (set.has(el.id) && el.groupIds.length) groups.add(el.groupIds[el.groupIds.length - 1]);
  }
  for (const el of elements) {
    if (el.groupIds.length && groups.has(el.groupIds[el.groupIds.length - 1])) set.add(el.id);
  }
  return set;
}

/** Ids of elements that should be selected when `el` is clicked (its outermost group). */
export function selectionForClick(elements, el) {
  if (el.containerId) {
    const container = elements.find((e) => e.id === el.containerId);
    if (container) el = container;
  }
  if (!el.groupIds.length) return [el.id];
  const g = el.groupIds[el.groupIds.length - 1];
  return elements.filter((e) => e.groupIds.includes(g) && !e.containerId).map((e) => e.id);
}

/** Bound text ids for a set of containers. */
export function withBoundText(elements, ids) {
  const set = new Set(ids);
  for (const el of elements) if (el.containerId && set.has(el.containerId)) set.add(el.id);
  return set;
}

export function deleteElements(elements, ids) {
  const del = withBoundText(elements, ids);
  if (!del.size) return elements;
  const out = [];
  for (const el of elements) {
    if (del.has(el.id)) continue;
    let next = el;
    if (el.startBinding && del.has(el.startBinding.elementId)) next = mutate(next, { startBinding: null });
    if (el.endBinding && del.has(el.endBinding.elementId)) next = mutate(next, { endBinding: null });
    out.push(next);
  }
  return out;
}

/** Keep bound text directly above its container in z-order. */
function normalizeOrder(elements) {
  const texts = new Map();
  const rest = [];
  for (const el of elements) {
    if (el.containerId) texts.set(el.containerId, [...(texts.get(el.containerId) || []), el]);
    else rest.push(el);
  }
  const ids = new Set(rest.map((e) => e.id));
  const out = [];
  for (const el of rest) {
    out.push(el);
    if (texts.has(el.id)) out.push(...texts.get(el.id));
  }
  // orphan texts (container missing) stay at the end
  for (const [cid, list] of texts) if (!ids.has(cid)) out.push(...list);
  return out;
}

export function reorder(elements, ids, direction) {
  const set = new Set(ids);
  let arr = elements.filter((e) => !e.containerId);
  if (direction === 'front') {
    arr = [...arr.filter((e) => !set.has(e.id)), ...arr.filter((e) => set.has(e.id))];
  } else if (direction === 'back') {
    arr = [...arr.filter((e) => set.has(e.id)), ...arr.filter((e) => !set.has(e.id))];
  } else if (direction === 'forward') {
    for (let i = arr.length - 2; i >= 0; i--) {
      if (set.has(arr[i].id) && !set.has(arr[i + 1].id)) {
        [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]];
      }
    }
  } else if (direction === 'backward') {
    for (let i = 1; i < arr.length; i++) {
      if (set.has(arr[i].id) && !set.has(arr[i - 1].id)) {
        [arr[i], arr[i - 1]] = [arr[i - 1], arr[i]];
      }
    }
  }
  const byContainer = elements.filter((e) => e.containerId);
  return normalizeOrder([...arr, ...byContainer]);
}

export function groupElements(elements, ids) {
  const set = new Set(ids);
  if (set.size < 2) return { elements, groupId: null };
  const groupId = randomId();
  return {
    groupId,
    elements: elements.map((e) => (set.has(e.id) ? mutate(e, { groupIds: [...e.groupIds, groupId] }) : e)),
  };
}

export function ungroupElements(elements, ids) {
  const set = new Set(ids);
  return elements.map((e) =>
    set.has(e.id) && e.groupIds.length ? mutate(e, { groupIds: e.groupIds.slice(0, -1) }) : e,
  );
}

/** Duplicate the given elements (and their bound text) with an offset. */
export function duplicateElements(elements, ids, offset = [10, 10]) {
  const set = withBoundText(elements, ids);
  const source = elements.filter((e) => set.has(e.id));
  const clones = cloneElements(source, offset);
  const out = normalizeOrder([...elements, ...clones]);
  return { elements: out, newIds: clones.filter((c) => !c.containerId).map((c) => c.id) };
}

export function syncZIndex(elements) {
  let changed = false;
  const out = elements.map((e, i) => {
    if (e.zIndex === i) return e;
    changed = true;
    return { ...e, zIndex: i };
  });
  return changed ? out : elements;
}
