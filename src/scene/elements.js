// Element model (see PRD §9 "Model Data") and helpers to create and update
// elements. Elements are treated as immutable: every change returns a new object.

import { randomId, randomSeed } from '../renderer/rng.js';

export const ELEMENT_TYPES = ['rectangle', 'diamond', 'ellipse', 'arrow', 'line', 'draw', 'text', 'image'];
export const SHAPE_TYPES = new Set(['rectangle', 'diamond', 'ellipse']);
export const LINEAR_TYPES = new Set(['arrow', 'line']);
export const POINT_TYPES = new Set(['arrow', 'line', 'draw']);

export const STROKE_COLORS = ['#1e1e1e', '#e03131', '#2f9e44', '#1971c2', '#f08c00'];
export const BACKGROUND_COLORS = ['transparent', '#ffc9c9', '#b2f2bb', '#a5d8ff', '#ffec99'];
export const CANVAS_COLORS = ['#ffffff', '#f8f9fa', '#f5faff', '#fffce8', '#fdf8f6'];
export const STROKE_WIDTHS = [1, 2, 4];
export const FONT_SIZES = { S: 16, M: 20, L: 28, XL: 36 };
export const ARROWHEADS = [null, 'arrow', 'triangle', 'dot', 'bar'];

export const DEFAULT_ITEM = {
  strokeColor: '#1e1e1e',
  backgroundColor: 'transparent',
  fillStyle: 'hachure',
  strokeWidth: 2,
  strokeStyle: 'solid',
  roughness: 1,
  roundness: 'round',
  opacity: 100,
  fontFamily: 'hand',
  fontSize: 20,
  textAlign: 'left',
  startArrowhead: null,
  endArrowhead: 'arrow',
};

export function newElement(type, props = {}) {
  const now = Date.now();
  const el = {
    id: randomId(),
    type,
    x: 0,
    y: 0,
    width: 0,
    height: 0,
    angle: 0,
    strokeColor: DEFAULT_ITEM.strokeColor,
    backgroundColor: DEFAULT_ITEM.backgroundColor,
    fillStyle: DEFAULT_ITEM.fillStyle,
    strokeWidth: DEFAULT_ITEM.strokeWidth,
    strokeStyle: DEFAULT_ITEM.strokeStyle,
    roughness: DEFAULT_ITEM.roughness,
    roundness: DEFAULT_ITEM.roundness,
    opacity: DEFAULT_ITEM.opacity,
    seed: randomSeed(),
    groupIds: [],
    zIndex: 0,
    points: null,
    pressures: null,
    startBinding: null,
    endBinding: null,
    startArrowhead: null,
    endArrowhead: null,
    text: '',
    fontFamily: DEFAULT_ITEM.fontFamily,
    fontSize: DEFAULT_ITEM.fontSize,
    textAlign: DEFAULT_ITEM.textAlign,
    containerId: null,
    fileId: null,
    version: 1,
    updatedAt: now,
    isDeleted: false,
    ...props,
  };
  if (POINT_TYPES.has(type) && !el.points) el.points = [[0, 0]];
  return el;
}

/** Return a new element with the changes applied and the version bumped. */
export function mutate(el, changes) {
  return { ...el, ...changes, version: (el.version || 0) + 1, updatedAt: Date.now() };
}

/** Item properties from the "current item" defaults that apply to a type. */
export function itemPropsFor(type, item) {
  const props = {
    strokeColor: item.strokeColor,
    opacity: item.opacity,
  };
  if (type !== 'text' && type !== 'image') {
    props.strokeWidth = item.strokeWidth;
  }
  if (SHAPE_TYPES.has(type)) {
    Object.assign(props, {
      backgroundColor: item.backgroundColor,
      fillStyle: item.fillStyle,
      strokeStyle: item.strokeStyle,
      roughness: item.roughness,
      roundness: item.roundness,
    });
  }
  if (LINEAR_TYPES.has(type)) {
    Object.assign(props, {
      strokeStyle: item.strokeStyle,
      roughness: item.roughness,
      roundness: item.roundness,
    });
  }
  if (type === 'arrow') {
    props.startArrowhead = item.startArrowhead;
    props.endArrowhead = item.endArrowhead;
  }
  if (type === 'text') {
    Object.assign(props, {
      fontFamily: item.fontFamily,
      fontSize: item.fontSize,
      textAlign: item.textAlign,
    });
  }
  return props;
}

/**
 * Point-based elements keep points relative to (x, y) with the first point at
 * [0, 0]. This recomputes x/y/width/height after the points changed.
 * `absPoints` are scene coordinates.
 */
export function withAbsolutePoints(el, absPoints, extra = {}) {
  const [ox, oy] = absPoints[0];
  const points = absPoints.map(([x, y]) => [x - ox, y - oy]);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of points) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return mutate(el, {
    x: ox,
    y: oy,
    points,
    width: maxX - minX,
    height: maxY - minY,
    ...extra,
  });
}

export function absolutePoints(el) {
  return el.points.map(([x, y]) => [el.x + x, el.y + y]);
}

/** Duplicate elements with new ids, keeping internal links (groups, bindings, text). */
export function cloneElements(elements, offset = [0, 0]) {
  const idMap = new Map();
  const groupMap = new Map();
  for (const el of elements) idMap.set(el.id, randomId());
  const mapGroup = (g) => {
    if (!groupMap.has(g)) groupMap.set(g, randomId());
    return groupMap.get(g);
  };
  const remapBinding = (b) => (b && idMap.has(b.elementId) ? { ...b, elementId: idMap.get(b.elementId) } : null);
  return elements.map((el) => ({
    ...el,
    id: idMap.get(el.id),
    x: el.x + offset[0],
    y: el.y + offset[1],
    seed: randomSeed(),
    groupIds: el.groupIds.map(mapGroup),
    startBinding: remapBinding(el.startBinding),
    endBinding: remapBinding(el.endBinding),
    containerId: el.containerId && idMap.has(el.containerId) ? idMap.get(el.containerId) : null,
    version: 1,
    updatedAt: Date.now(),
  }));
}

/** Fill in missing fields so elements from files or older versions are safe to use. */
export function restoreElement(raw) {
  if (!raw || typeof raw !== 'object' || !ELEMENT_TYPES.includes(raw.type)) return null;
  const num = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  const base = newElement(raw.type);
  const el = {
    ...base,
    ...raw,
    id: typeof raw.id === 'string' && raw.id ? raw.id : base.id,
    x: num(raw.x),
    y: num(raw.y),
    width: num(raw.width),
    height: num(raw.height),
    angle: num(raw.angle),
    opacity: Math.min(100, Math.max(0, num(raw.opacity, 100))),
    strokeWidth: num(raw.strokeWidth, 2),
    roughness: Math.min(2, Math.max(0, num(raw.roughness, 1))),
    fontSize: num(raw.fontSize, 20) || 20,
    seed: num(raw.seed, base.seed),
    groupIds: Array.isArray(raw.groupIds) ? raw.groupIds.filter((g) => typeof g === 'string') : [],
    text: typeof raw.text === 'string' ? raw.text : '',
    isDeleted: false,
  };
  if (POINT_TYPES.has(el.type)) {
    const pts = Array.isArray(raw.points)
      ? raw.points.filter((p) => Array.isArray(p) && p.length >= 2).map((p) => [num(p[0]), num(p[1])])
      : [];
    el.points = pts.length ? pts : [[0, 0]];
    if (el.type === 'draw' && Array.isArray(raw.pressures) && raw.pressures.length === el.points.length) {
      el.pressures = raw.pressures.map((p) => num(p, 0.5));
    } else {
      el.pressures = null;
    }
  } else {
    el.points = null;
  }
  return el;
}

export function isVisibleElement(el) {
  return !el.isDeleted;
}
