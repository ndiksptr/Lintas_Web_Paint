// High-level editor actions used by the keyboard, menus and panels.

import { getState, setState, getSelectedElements, selectionMap, showToast } from './store.js';
import { commit } from './history.js';
import {
  newElement, mutate, itemPropsFor, cloneElements, restoreElement,
  SHAPE_TYPES, LINEAR_TYPES, DEFAULT_ITEM,
} from './elements.js';
import {
  deleteElements, duplicateElements, groupElements, ungroupElements, reorder,
  expandSelection, withBoundText,
} from './ops.js';
import { syncDependents, fitContainerToText, layoutBoundText, getBoundText } from './binding.js';
import { getCommonBounds } from './geometry.js';
import { fontString, measureText, LINE_HEIGHT } from './text.js';
import { transient } from './transient.js';
import { prefs } from '../storage/prefs.js';
import { addImageFile, SUPPORTED_IMAGE_TYPES } from '../storage/images.js';
import { t } from '../i18n/index.js';

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 30;

const STICKY_TOOLS = new Set(['hand', 'draw', 'eraser', 'selection']);

export function setElements(elements, { commit: doCommit = false } = {}) {
  setState({ elements });
  if (doCommit) commit();
}

/* ---------------- tools ---------------- */

export function setTool(tool) {
  if (tool === 'image') {
    pickImage();
    return;
  }
  const s = getState();
  if (s.editingTextId) finishTextEditing();
  setState({
    tool,
    editingLinearId: null,
    selectedIds: tool === 'selection' ? s.selectedIds : {},
  });
}

export function toggleToolLock() {
  setState({ toolLocked: !getState().toolLocked });
}

/** Called after an element was created with a tool (F-32). */
export function afterCreate() {
  const s = getState();
  if (!s.toolLocked && !STICKY_TOOLS.has(s.tool)) setState({ tool: 'selection' });
}

/* ---------------- viewport ---------------- */

export function clampZoom(z) {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
}

export function zoomAt(nextZoom, sx, sy) {
  const { appState } = getState();
  const z = clampZoom(nextZoom);
  const sceneX = sx / appState.zoom - appState.scrollX;
  const sceneY = sy / appState.zoom - appState.scrollY;
  setState({
    appState: { ...appState, zoom: z, scrollX: sx / z - sceneX, scrollY: sy / z - sceneY },
  });
}

function viewportCenter() {
  const { width, height } = getState().viewport;
  return [width / 2, height / 2];
}

const ZOOM_STEPS = [0.1, 0.15, 0.2, 0.25, 0.33, 0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30];

export function zoomIn() {
  const z = getState().appState.zoom;
  const next = ZOOM_STEPS.find((s) => s > z + 0.001) ?? MAX_ZOOM;
  zoomAt(next, ...viewportCenter());
}

export function zoomOut() {
  const z = getState().appState.zoom;
  const next = [...ZOOM_STEPS].reverse().find((s) => s < z - 0.001) ?? MIN_ZOOM;
  zoomAt(next, ...viewportCenter());
}

export function resetZoom() {
  zoomAt(1, ...viewportCenter());
}

export function zoomToFit() {
  const s = getState();
  const els = s.elements.filter((e) => !e.isDeleted);
  if (!els.length) {
    setState({ appState: { ...s.appState, zoom: 1, scrollX: 0, scrollY: 0 } });
    return;
  }
  const [x1, y1, x2, y2] = getCommonBounds(els, true);
  const { width, height } = s.viewport;
  const pad = Math.min(80, width * 0.1);
  const z = clampZoom(Math.min((width - pad * 2) / (x2 - x1 || 1), (height - pad * 2) / (y2 - y1 || 1), 2));
  setState({
    appState: {
      ...s.appState,
      zoom: z,
      scrollX: width / 2 / z - (x1 + x2) / 2,
      scrollY: height / 2 / z - (y1 + y2) / 2,
    },
  });
}

export function scrollBy(dx, dy) {
  const { appState } = getState();
  setState({ appState: { ...appState, scrollX: appState.scrollX + dx, scrollY: appState.scrollY + dy } });
}

/** Scene point at the center of the screen. */
export function sceneCenter() {
  const { appState, viewport } = getState();
  return [viewport.width / 2 / appState.zoom - appState.scrollX, viewport.height / 2 / appState.zoom - appState.scrollY];
}

export function toggleGrid() {
  const { appState } = getState();
  setState({ appState: { ...appState, gridMode: !appState.gridMode } });
}

export function setCanvasBackground(color) {
  const { appState } = getState();
  setState({ appState: { ...appState, viewBackgroundColor: color } });
}

/* ---------------- selection ---------------- */

export function selectAll() {
  const s = getState();
  if (s.editingTextId) return;
  setState({
    tool: 'selection',
    selectedIds: selectionMap(s.elements.filter((e) => !e.containerId).map((e) => e.id)),
    editingLinearId: null,
  });
}

export function clearSelection() {
  setState({ selectedIds: {}, editingLinearId: null });
}

export function deleteSelected() {
  const s = getState();
  const ids = Object.keys(s.selectedIds);
  if (!ids.length) return;
  setState({ elements: deleteElements(s.elements, ids), selectedIds: {}, editingLinearId: null });
  commit();
}

export function duplicateSelected() {
  const s = getState();
  const ids = Object.keys(s.selectedIds);
  if (!ids.length) return;
  const { elements, newIds } = duplicateElements(s.elements, ids);
  setState({ elements, selectedIds: selectionMap(newIds) });
  commit();
}

export function groupSelected() {
  const s = getState();
  const ids = Object.keys(s.selectedIds);
  const { elements, groupId } = groupElements(s.elements, ids);
  if (!groupId) return;
  setState({ elements });
  commit();
}

export function ungroupSelected() {
  const s = getState();
  const ids = Object.keys(s.selectedIds);
  if (!ids.length) return;
  setState({ elements: ungroupElements(s.elements, ids) });
  commit();
}

export function reorderSelected(direction) {
  const s = getState();
  const ids = [...withBoundText(s.elements, Object.keys(s.selectedIds))];
  if (!ids.length) return;
  setState({ elements: reorder(s.elements, ids, direction) });
  commit();
}

let nudgeTimer = null;
export function nudgeSelected(dx, dy) {
  const s = getState();
  const ids = withBoundText(s.elements, Object.keys(s.selectedIds));
  if (!ids.size) return false;
  let elements = s.elements.map((e) => (ids.has(e.id) ? mutate(e, { x: e.x + dx, y: e.y + dy }) : e));
  elements = syncDependents(elements, ids);
  setState({ elements });
  // a burst of key presses counts as one undo step
  clearTimeout(nudgeTimer);
  nudgeTimer = setTimeout(commit, 400);
  return true;
}

/* ---------------- properties ---------------- */

const TEXT_PROPS = new Set(['fontFamily', 'fontSize', 'textAlign']);

function supports(el, key) {
  const t = el.type;
  switch (key) {
    case 'strokeColor':
    case 'opacity':
      return t !== 'image' || key === 'opacity';
    case 'backgroundColor':
    case 'fillStyle':
      return SHAPE_TYPES.has(t);
    case 'strokeWidth':
      return t !== 'text' && t !== 'image';
    case 'strokeStyle':
    case 'roughness':
      return SHAPE_TYPES.has(t) || LINEAR_TYPES.has(t);
    case 'roundness':
      return t === 'rectangle' || t === 'diamond' || LINEAR_TYPES.has(t);
    case 'startArrowhead':
    case 'endArrowhead':
      return t === 'arrow';
    default:
      return TEXT_PROPS.has(key) ? t === 'text' : false;
  }
}

function refreshTextSize(el) {
  if (el.containerId) return el;
  const m = measureText(el.text, fontString(el), el.fontSize);
  return mutate(el, { width: m.width, height: m.height });
}

/** Change properties of the selection and remember them as defaults. */
export function applyProps(patch) {
  const s = getState();
  const currentItem = { ...s.currentItem, ...patch };
  setState({ currentItem });
  const toSave = {};
  for (const k of Object.keys(DEFAULT_ITEM)) toSave[k] = currentItem[k];
  prefs.setJSON('defaults', toSave);

  const selected = Object.keys(s.selectedIds);
  if (!selected.length) return;
  // properties also reach text inside selected shapes
  const targetIds = withBoundText(s.elements, selected);
  const changed = new Set();
  let elements = s.elements.map((el) => {
    if (!targetIds.has(el.id)) return el;
    const changes = {};
    for (const [k, v] of Object.entries(patch)) if (supports(el, k)) changes[k] = v;
    if (!Object.keys(changes).length) return el;
    changed.add(el.id);
    let next = mutate(el, changes);
    if (next.type === 'text') next = refreshTextSize(next);
    return next;
  });
  // grow containers whose text got bigger
  const byId = new Map(elements.map((e) => [e.id, e]));
  elements = elements.map((el) => {
    if (!SHAPE_TYPES.has(el.type)) return el;
    const text = elements.find((x) => x.containerId === el.id);
    if (!text || !changed.has(text.id)) return el;
    const grown = fitContainerToText(el, text);
    if (grown !== el) {
      changed.add(el.id);
      byId.set(el.id, grown);
    }
    return grown;
  });
  elements = syncDependents(elements, changed);
  setState({ elements });
  commit();
}

/* ---------------- text editing ---------------- */

let textEditOrigin = null; // elements before editing started

export function startTextEditing(id) {
  textEditOrigin = getState().elements;
  setState({ editingTextId: id, selectedIds: {}, editingLinearId: null });
}

/** Create an empty text at a scene point and start editing it. */
export function createTextAt(point) {
  const s = getState();
  const props = itemPropsFor('text', s.currentItem);
  const h = props.fontSize * LINE_HEIGHT;
  const el = newElement('text', { ...props, x: point[0], y: point[1] - h / 2, width: 2, height: h });
  textEditOrigin = s.elements;
  setState({ elements: [...s.elements, el], editingTextId: el.id, selectedIds: {}, editingLinearId: null });
  return el;
}

/** Double-click on an element: edit its text, or add text inside it. */
export function editTextOf(el) {
  const s = getState();
  if (el.type === 'text') {
    startTextEditing(el.id);
    return;
  }
  if (!SHAPE_TYPES.has(el.type) && !LINEAR_TYPES.has(el.type)) return;
  const existing = getBoundText(s.elements, el.id);
  if (existing) {
    startTextEditing(existing.id);
    return;
  }
  const props = itemPropsFor('text', s.currentItem);
  let text = newElement('text', {
    ...props,
    textAlign: 'center',
    strokeColor: el.strokeColor,
    containerId: el.id,
    groupIds: el.groupIds,
  });
  text = layoutBoundText(text, el);
  textEditOrigin = s.elements;
  // insert right above the container
  const idx = s.elements.findIndex((e) => e.id === el.id);
  const elements = [...s.elements.slice(0, idx + 1), text, ...s.elements.slice(idx + 1)];
  setState({ elements, editingTextId: text.id, selectedIds: {}, editingLinearId: null });
}

export function updateEditingText(value) {
  const s = getState();
  const id = s.editingTextId;
  if (!id) return;
  let elements = s.elements.map((e) => (e.id === id ? mutate(e, { text: value }) : e));
  const el = elements.find((e) => e.id === id);
  if (!el) return;
  if (el.containerId) {
    const container = elements.find((e) => e.id === el.containerId);
    if (container) {
      const grown = fitContainerToText(container, el);
      if (grown !== container) elements = elements.map((e) => (e.id === grown.id ? grown : e));
      elements = syncDependents(elements, [container.id, el.id]);
    }
  } else {
    const m = measureText(value, fontString(el), el.fontSize);
    elements = elements.map((e) => (e.id === id ? { ...e, width: Math.max(2, m.width), height: m.height } : e));
    elements = syncDependents(elements, [id]);
  }
  setState({ elements });
}

export function finishTextEditing() {
  const s = getState();
  const id = s.editingTextId;
  if (!id) return;
  const el = s.elements.find((e) => e.id === id);
  setState({ editingTextId: null });
  if (!el) return;
  const wasNew = textEditOrigin && !textEditOrigin.some((e) => e.id === id);
  if (!el.text.trim()) {
    if (wasNew) setState({ elements: textEditOrigin });
    else setState({ elements: deleteElements(s.elements, [id]) });
  } else {
    const selectId = el.containerId || el.id;
    setState({ selectedIds: { [selectId]: true } });
  }
  textEditOrigin = null;
  if (!s.toolLocked && s.tool !== 'selection') setState({ tool: 'selection' });
  commit();
}

/* ---------------- images ---------------- */

export function pickImage() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = SUPPORTED_IMAGE_TYPES.join(',');
  input.multiple = true;
  input.onchange = () => {
    if (input.files?.length) insertImageFiles([...input.files], sceneCenter());
  };
  input.click();
}

export async function insertImageFiles(files, point) {
  const s = getState();
  const created = [];
  let offset = 0;
  for (const file of files) {
    try {
      const { fileId, width, height } = await addImageFile(file);
      const { viewport, appState } = getState();
      const maxSide = Math.min(viewport.width, viewport.height) * 0.6 / appState.zoom;
      const scale = Math.min(1, maxSide / Math.max(width, height));
      const w = width * scale, h = height * scale;
      created.push(newElement('image', {
        fileId,
        x: point[0] - w / 2 + offset,
        y: point[1] - h / 2 + offset,
        width: w,
        height: h,
        strokeColor: 'transparent',
        opacity: s.currentItem.opacity,
      }));
      offset += 20;
    } catch {
      showToast(t('toast.imageError'), 'error');
    }
  }
  if (!created.length) return;
  setState({
    elements: [...getState().elements, ...created],
    selectedIds: selectionMap(created.map((e) => e.id)),
    tool: getState().toolLocked ? getState().tool : 'selection',
  });
  commit();
}

/* ---------------- clipboard ---------------- */

const CLIPBOARD_TYPE = 'lintas/clipboard';
let internalClipboard = null;

function selectedWithText() {
  const s = getState();
  const ids = withBoundText(s.elements, Object.keys(s.selectedIds));
  return s.elements.filter((e) => ids.has(e.id));
}

export function copySelectionToClipboard(event) {
  const els = selectedWithText();
  if (!els.length) return false;
  const payload = JSON.stringify({ type: CLIPBOARD_TYPE, elements: els });
  internalClipboard = payload;
  if (event?.clipboardData) {
    event.clipboardData.setData('text/plain', payload);
    event.preventDefault();
  } else {
    navigator.clipboard?.writeText(payload).catch(() => {});
  }
  return true;
}

export function cutSelectionToClipboard(event) {
  if (copySelectionToClipboard(event)) deleteSelected();
}

function pastePoint() {
  const p = transient.pointer;
  if (p) {
    const { appState, viewport } = getState();
    const sx = (p[0] + appState.scrollX) * appState.zoom;
    const sy = (p[1] + appState.scrollY) * appState.zoom;
    if (sx >= 0 && sy >= 0 && sx <= viewport.width && sy <= viewport.height) return p;
  }
  return sceneCenter();
}

export function pasteElements(rawElements) {
  const restored = rawElements.map(restoreElement).filter(Boolean);
  if (!restored.length) return;
  const roots = restored.filter((e) => !e.containerId);
  const [x1, y1, x2, y2] = getCommonBounds(roots.length ? roots : restored);
  const [px, py] = pastePoint();
  const clones = cloneElements(restored, [px - (x1 + x2) / 2, py - (y1 + y2) / 2]);
  const s = getState();
  setState({
    elements: [...s.elements, ...clones],
    selectedIds: selectionMap(clones.filter((c) => !c.containerId).map((c) => c.id)),
    tool: 'selection',
    editingLinearId: null,
  });
  commit();
}

function pasteText(text) {
  const s = getState();
  const props = itemPropsFor('text', s.currentItem);
  const m = measureText(text, fontString(props), props.fontSize);
  const [px, py] = pastePoint();
  const el = newElement('text', { ...props, text, x: px - m.width / 2, y: py - m.height / 2, width: m.width, height: m.height });
  setState({ elements: [...s.elements, el], selectedIds: { [el.id]: true }, tool: 'selection' });
  commit();
}

export function handlePaste(event) {
  const data = event.clipboardData;
  const files = data ? [...data.files].filter((f) => f.type.startsWith('image/')) : [];
  if (files.length) {
    event.preventDefault();
    insertImageFiles(files, pastePoint());
    return;
  }
  const text = data ? data.getData('text/plain') : internalClipboard;
  if (!text) return;
  event.preventDefault();
  try {
    const parsed = JSON.parse(text);
    if (parsed && parsed.type === CLIPBOARD_TYPE && Array.isArray(parsed.elements)) {
      pasteElements(parsed.elements);
      return;
    }
  } catch {
    /* plain text */
  }
  if (text.trim()) pasteText(text.trim());
}

/* ---------------- misc ---------------- */

export function clearCanvas() {
  setState({ elements: [], selectedIds: {}, editingLinearId: null, editingTextId: null });
  commit();
}

export function toggleTheme() {
  const theme = getState().theme === 'dark' ? 'light' : 'dark';
  setState({ theme });
  prefs.set('theme', theme);
}

export function setLang(lang) {
  setState({ lang });
  prefs.set('lang', lang);
}

export function selectElements(ids) {
  const s = getState();
  setState({ selectedIds: selectionMap([...expandSelection(s.elements, ids)]) });
}

export { getSelectedElements };
