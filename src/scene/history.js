// Undo/redo (F-100..F-103). Elements are immutable, so a snapshot is just the
// element array reference. A drag updates elements many times but only one
// commit() happens at the end, so it counts as a single step.
// History is kept per drawing while the page is open (F-102).

import { getState, setState } from './store.js';

const LIMIT = 200;
const perDrawing = new Map();

function stacks() {
  const id = getState().drawingId || '_';
  let s = perDrawing.get(id);
  if (!s) {
    s = { undo: [], redo: [], last: getState().elements };
    perDrawing.set(id, s);
  }
  return s;
}

function publish(s) {
  setState({ canUndo: s.undo.length > 0, canRedo: s.redo.length > 0 });
}

/** Start history for a freshly loaded drawing. */
export function resetHistory() {
  const id = getState().drawingId || '_';
  const s = perDrawing.get(id);
  if (s && s.last === getState().elements) {
    publish(s);
    return;
  }
  const fresh = { undo: [], redo: [], last: getState().elements };
  perDrawing.set(id, fresh);
  publish(fresh);
}

export function forgetHistory(drawingId) {
  perDrawing.delete(drawingId);
}

/** Record the current elements as a new step if they changed. */
export function commit() {
  const s = stacks();
  const current = getState().elements;
  if (current === s.last) return;
  s.undo.push(s.last);
  if (s.undo.length > LIMIT) s.undo.shift();
  s.redo = [];
  s.last = current;
  publish(s);
}

/** Forget uncommitted changes (e.g. a cancelled drag). */
export function revertToLastCommit() {
  const s = stacks();
  setState({ elements: s.last });
}

function cleanSelection(elements) {
  const sel = getState().selectedIds;
  const ids = new Set(elements.map((e) => e.id));
  const next = {};
  for (const id in sel) if (ids.has(id)) next[id] = true;
  return next;
}

export function undo() {
  commit();
  const s = stacks();
  if (!s.undo.length) return;
  s.redo.push(s.last);
  s.last = s.undo.pop();
  setState({
    elements: s.last,
    selectedIds: cleanSelection(s.last),
    editingLinearId: null,
  });
  publish(s);
}

export function redo() {
  const s = stacks();
  if (!s.redo.length) return;
  s.undo.push(s.last);
  s.last = s.redo.pop();
  setState({
    elements: s.last,
    selectedIds: cleanSelection(s.last),
    editingLinearId: null,
  });
  publish(s);
}
