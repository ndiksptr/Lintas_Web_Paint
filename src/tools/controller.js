// Pointer controller: turns Pointer Events (mouse, touch, pen) into tool
// gestures, panning (space+drag, middle button, hand tool, two fingers) and
// zooming (Ctrl+wheel, pinch).

import { getState, setState, getSelectedElements } from '../scene/store.js';
import {
  zoomAt, scrollBy, finishTextEditing, setTool, createTextAt, editTextOf, clearSelection,
} from '../scene/actions.js';
import { transient } from '../scene/transient.js';
import { requestRender } from '../renderer/scheduler.js';
import { startShape } from './shape.js';
import { startLinear, multiPointHover, finishLinear, cancelLinear, isDrafting } from './linear.js';
import { startFreedraw } from './freedraw.js';
import { startEraser } from './eraser.js';
import { startSelection, hitAt } from './select.js';
import { getTransformFrame, getHandles, hitHandle, cursorForHandle, usesPointHandles, transformTargets } from '../scene/transform.js';
import { absolutePoints, LINEAR_TYPES, SHAPE_TYPES } from '../scene/elements.js';
import { nearestPoint } from './util.js';

const ERASER_CURSOR =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='20' height='20'%3E%3Ccircle cx='10' cy='10' r='6' fill='white' stroke='%23555' stroke-width='1.5'/%3E%3C/svg%3E\") 10 10, crosshair";

let canvas = null;
const pointers = new Map(); // pointerId -> [sx, sy]
let gesture = null;
let gesturePointer = null;
let pinch = null;
let spaceDown = false;
let lastDown = { time: 0, x: 0, y: 0 };

function screenPoint(e) {
  const r = canvas.getBoundingClientRect();
  return [e.clientX - r.left, e.clientY - r.top];
}

export function toScene([sx, sy]) {
  const { zoom, scrollX, scrollY } = getState().appState;
  return [sx / zoom - scrollX, sy / zoom - scrollY];
}

function setCursor(c) {
  if (canvas && canvas.style.cursor !== c) canvas.style.cursor = c;
}

function startPan(sp0) {
  const a0 = getState().appState;
  setCursor('grabbing');
  return {
    move(_q, _e, sp) {
      const { appState } = getState();
      setState({
        appState: {
          ...appState,
          scrollX: a0.scrollX + (sp[0] - sp0[0]) / a0.zoom,
          scrollY: a0.scrollY + (sp[1] - sp0[1]) / a0.zoom,
        },
      });
    },
    up() {
      updateCursor(null);
    },
    cancel() {},
  };
}

function startTextTool(p) {
  return {
    move() {},
    up() {
      const hit = hitAt(p, { insideAll: true });
      if (hit && (hit.type === 'text' || SHAPE_TYPES.has(hit.type))) editTextOf(hit);
      else createTextAt(p);
    },
    cancel() {},
  };
}

function startPinch() {
  const [a, b] = [...pointers.values()];
  const { appState } = getState();
  const center = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  pinch = {
    dist: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1,
    zoom: appState.zoom,
    scene: [center[0] / appState.zoom - appState.scrollX, center[1] / appState.zoom - appState.scrollY],
  };
}

function updatePinch() {
  const [a, b] = [...pointers.values()];
  const center = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const dist = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
  const z = Math.min(30, Math.max(0.1, (pinch.zoom * dist) / pinch.dist));
  const { appState } = getState();
  setState({
    appState: {
      ...appState,
      zoom: z,
      scrollX: center[0] / z - pinch.scene[0],
      scrollY: center[1] / z - pinch.scene[1],
    },
  });
}

function cancelGesture() {
  if (gesture) gesture.cancel?.();
  gesture = null;
  gesturePointer = null;
  requestRender();
}

function onPointerDown(e) {
  if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;
  const s = getState();
  if (s.editingTextId) {
    finishTextEditing();
    return;
  }
  if (s.menuOpen) setState({ menuOpen: false });
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    /* ignore */
  }
  const sp = screenPoint(e);
  pointers.set(e.pointerId, sp);

  if (pointers.size === 2) {
    // second finger: switch to pinch zoom / pan and drop the started gesture
    cancelGesture();
    startPinch();
    return;
  }
  if (pointers.size > 2) return;

  const p = toScene(sp);
  transient.pointer = p;
  const now = performance.now();
  const isDouble = now - lastDown.time < 350 && Math.hypot(sp[0] - lastDown.x, sp[1] - lastDown.y) < 10;
  lastDown = isDouble ? { time: 0, x: 0, y: 0 } : { time: now, x: sp[0], y: sp[1] };

  gesturePointer = e.pointerId;
  if (e.button === 1 || spaceDown || s.tool === 'hand') {
    e.preventDefault();
    gesture = startPan(sp);
    return;
  }
  switch (s.tool) {
    case 'selection':
      gesture = startSelection(p, e, { isDouble });
      break;
    case 'rectangle':
    case 'diamond':
    case 'ellipse':
      gesture = startShape(s.tool, p);
      break;
    case 'arrow':
    case 'line':
      gesture = startLinear(s.tool, p, e);
      break;
    case 'draw':
      gesture = startFreedraw(p, e);
      break;
    case 'eraser':
      gesture = startEraser(p);
      break;
    case 'text':
      gesture = startTextTool(p);
      break;
    default:
      gesture = null;
  }
  requestRender();
}

function onPointerMove(e) {
  if (!canvas) return;
  const sp = screenPoint(e);
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, sp);
  if (pinch) {
    if (pointers.size >= 2) updatePinch();
    return;
  }
  const p = toScene(sp);
  transient.pointer = p;
  if (gesture && e.pointerId === gesturePointer) {
    let samples = null;
    if (getState().tool === 'draw' && e.getCoalescedEvents) {
      const list = e.getCoalescedEvents();
      if (list.length > 1) samples = list.map((ce) => ({ p: toScene(screenPoint(ce)), pressure: ce.pressure }));
    }
    gesture.move(p, e, sp, samples);
    requestRender();
    return;
  }
  if (isDrafting()) {
    multiPointHover(p, e);
    requestRender();
    return;
  }
  if (e.pointerType === 'mouse') updateCursor(p);
}

function onPointerUp(e) {
  if (!canvas) return;
  const had = pointers.delete(e.pointerId);
  try {
    canvas.releasePointerCapture(e.pointerId);
  } catch {
    /* ignore */
  }
  if (pinch) {
    if (pointers.size < 2) pinch = null;
    return;
  }
  if (!had || !gesture || e.pointerId !== gesturePointer) return;
  const sp = screenPoint(e);
  const g = gesture;
  gesture = null;
  gesturePointer = null;
  g.up(toScene(sp), e, sp);
  requestRender();
}

function onPointerCancel(e) {
  pointers.delete(e.pointerId);
  if (pinch && pointers.size < 2) pinch = null;
  if (e.pointerId === gesturePointer) cancelGesture();
}

function onWheel(e) {
  e.preventDefault();
  const sp = screenPoint(e);
  const { appState } = getState();
  const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
  if (e.ctrlKey || e.metaKey) {
    const dy = Math.max(-60, Math.min(60, e.deltaY * unit));
    zoomAt(appState.zoom * Math.exp(-dy * 0.006), sp[0], sp[1]);
    return;
  }
  let dx = e.deltaX * unit, dy = e.deltaY * unit;
  if (e.shiftKey && !dx) {
    dx = dy;
    dy = 0;
  }
  scrollBy(-dx / appState.zoom, -dy / appState.zoom);
}

function updateCursor(p) {
  const s = getState();
  if (spaceDown || s.tool === 'hand') return setCursor('grab');
  if (s.tool === 'eraser') return setCursor(ERASER_CURSOR);
  if (s.tool === 'text') return setCursor('text');
  if (s.tool !== 'selection') return setCursor('crosshair');
  if (!p) return setCursor('default');
  const zoom = s.appState.zoom;
  const selected = getSelectedElements(s);
  const targets = transformTargets(selected);
  if (s.editingLinearId || usesPointHandles(targets)) {
    const el = s.elements.find((x) => x.id === (s.editingLinearId || targets[0]?.id));
    if (el) {
      const idx = nearestPoint(absolutePoints(el), p, 9 / zoom);
      if (transient.hoverPointIndex !== idx) {
        transient.hoverPointIndex = idx >= 0 ? idx : null;
        requestRender();
      }
      if (idx >= 0) return setCursor('pointer');
    }
  }
  const frame = getTransformFrame(selected);
  if (frame) {
    const h = hitHandle(getHandles(frame, zoom), p, zoom);
    if (h) return setCursor(cursorForHandle(h, frame.angle));
  }
  return setCursor(hitAt(p) ? 'move' : 'default');
}

export const controller = {
  attach(el) {
    canvas = el;
    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointermove', onPointerMove);
    el.addEventListener('pointerup', onPointerUp);
    el.addEventListener('pointercancel', onPointerCancel);
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  },
  detach() {
    if (!canvas) return;
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerup', onPointerUp);
    canvas.removeEventListener('pointercancel', onPointerCancel);
    canvas.removeEventListener('wheel', onWheel);
    canvas = null;
  },
  setSpace(down) {
    spaceDown = down;
    updateCursor(null);
  },
  refreshCursor() {
    updateCursor(transient.pointer);
  },
  isBusy() {
    return !!gesture || !!pinch;
  },
  /** Esc: finish a multi-point line, cancel a drag, leave modes. */
  escape() {
    if (isDrafting()) {
      finishLinear();
      return;
    }
    if (gesture) {
      cancelGesture();
      return;
    }
    const s = getState();
    if (s.editingLinearId) {
      setState({ editingLinearId: null });
      return;
    }
    clearSelection();
    if (s.tool !== 'selection' && !s.toolLocked) setState({ tool: 'selection' });
  },
  /** Enter: finish a line, or edit the selected element. */
  enter() {
    if (isDrafting()) {
      finishLinear();
      return true;
    }
    const s = getState();
    const selected = getSelectedElements(s);
    if (selected.length !== 1) return false;
    const el = selected[0];
    if (LINEAR_TYPES.has(el.type)) {
      setState({ editingLinearId: s.editingLinearId === el.id ? null : el.id });
      return true;
    }
    if (el.type === 'text' || SHAPE_TYPES.has(el.type)) {
      editTextOf(el);
      return true;
    }
    return false;
  },
};

/** Switch tool, finishing any half-drawn line first. */
export function selectTool(tool) {
  if (isDrafting()) finishLinear();
  setTool(tool);
  updateCursor(null);
}

export { cancelLinear };
