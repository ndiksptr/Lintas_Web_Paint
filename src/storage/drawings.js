// Managing several drawings (F-114..F-120): load the last one on start,
// new / open / rename / duplicate / delete.

import { getState, setState, showToast, DEFAULT_APP_STATE } from '../scene/store.js';
import { restoreElement } from '../scene/elements.js';
import { resetHistory, forgetHistory } from '../scene/history.js';
import { resetTransient } from '../scene/transient.js';
import { randomId } from '../renderer/rng.js';
import {
  probeStorage, getDrawing, putDrawing, listDrawings, deleteDrawingRecord, allDrawingFileIds, deleteFile,
} from './db.js';
import { loadImagesFor } from './images.js';
import { flushSave, markClean, markPersisted, readEmergencyCopy, clearEmergencyCopy } from './autosave.js';
import { prefs } from './prefs.js';
import { t, localeOf } from '../i18n/index.js';
import { cancelLinear } from '../tools/linear.js';

export function defaultDrawingName() {
  const date = new Date().toLocaleDateString(localeOf(getState().lang), { day: 'numeric', month: 'short' });
  return `${t('drawing.untitled')} ${date}`;
}

function sanitizeAppState(a) {
  const src = a && typeof a === 'object' ? a : {};
  const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  return {
    viewBackgroundColor: typeof src.viewBackgroundColor === 'string' ? src.viewBackgroundColor : DEFAULT_APP_STATE.viewBackgroundColor,
    scrollX: num(src.scrollX, 0),
    scrollY: num(src.scrollY, 0),
    zoom: Math.min(30, Math.max(0.1, num(src.zoom, 1))),
    gridMode: !!src.gridMode,
  };
}

function resetEditor() {
  cancelLinear();
  resetTransient();
}

/** Put a stored drawing record into the editor. */
export function applyDrawing(rec) {
  resetEditor();
  const elements = (rec.elements || []).map(restoreElement).filter(Boolean);
  setState({
    drawingId: rec.id,
    drawingName: rec.name || defaultDrawingName(),
    createdAt: rec.createdAt || Date.now(),
    elements,
    appState: sanitizeAppState(rec.appState),
    selectedIds: {},
    editingTextId: null,
    editingLinearId: null,
    multiPointActive: false,
    loaded: true,
  });
  loadImagesFor(elements);
  resetHistory();
  markClean();
  markPersisted(rec.id, rec.updatedAt);
  prefs.set('lastDrawingId', rec.id);
}

function applyNew() {
  resetEditor();
  const bg = getState().appState.viewBackgroundColor;
  setState({
    drawingId: 'd_' + randomId(),
    drawingName: defaultDrawingName(),
    createdAt: Date.now(),
    elements: [],
    appState: { ...DEFAULT_APP_STATE, viewBackgroundColor: bg || DEFAULT_APP_STATE.viewBackgroundColor },
    selectedIds: {},
    editingTextId: null,
    editingLinearId: null,
    multiPointActive: false,
    loaded: true,
  });
  resetHistory();
  markClean();
}

export async function refreshDrawings() {
  try {
    setState({ drawings: await listDrawings() });
  } catch {
    setState({ drawings: [] });
  }
}

/** Startup: open the last drawing (F-114). */
export async function loadInitial() {
  const ok = await probeStorage();
  if (!ok) {
    setState({ storageWarning: true });
    applyNew();
    return;
  }
  try {
    // recover changes that might not have reached IndexedDB
    const pending = readEmergencyCopy();
    if (pending) {
      const existing = await getDrawing(pending.id);
      if (!existing || (existing.updatedAt || 0) < pending.updatedAt) {
        await putDrawing({ thumbnail: existing?.thumbnail || null, ...pending });
      }
      clearEmergencyCopy();
    }
    let rec = null;
    const lastId = prefs.get('lastDrawingId');
    if (lastId) rec = await getDrawing(lastId);
    if (!rec) {
      const list = await listDrawings();
      if (list.length) rec = await getDrawing(list[0].id);
    }
    if (rec) applyDrawing(rec);
    else applyNew();
  } catch {
    applyNew();
  }
  refreshDrawings();
}

export async function newDrawing() {
  await flushSave();
  applyNew();
  refreshDrawings();
}

export async function openDrawing(id) {
  if (id === getState().drawingId) return;
  await flushSave();
  const rec = await getDrawing(id);
  if (!rec) {
    refreshDrawings();
    return;
  }
  applyDrawing(rec);
  refreshDrawings();
}

export async function renameDrawing(id, name) {
  const clean = (name || '').trim().slice(0, 200);
  if (!clean) return;
  if (id === getState().drawingId) {
    setState({ drawingName: clean });
    await flushSave();
  } else {
    const rec = await getDrawing(id);
    if (rec) await putDrawing({ ...rec, name: clean });
  }
  refreshDrawings();
}

export async function duplicateDrawing(id) {
  await flushSave();
  let rec = await getDrawing(id);
  if (!rec && id === getState().drawingId) {
    const s = getState();
    rec = { id, name: s.drawingName, elements: s.elements, appState: s.appState, thumbnail: null };
  }
  if (!rec) return;
  const now = Date.now();
  await putDrawing({
    ...rec,
    id: 'd_' + randomId(),
    name: `${rec.name} ${t('drawing.copySuffix')}`,
    createdAt: now,
    updatedAt: now,
  });
  refreshDrawings();
}

/** Remove image files that no drawing uses anymore. */
async function collectGarbage(rec) {
  const fileIds = new Set((rec?.elements || []).filter((e) => e.fileId).map((e) => e.fileId));
  if (!fileIds.size) return;
  const used = await allDrawingFileIds(rec.id);
  for (const id of fileIds) if (!used.has(id)) await deleteFile(id).catch(() => {});
}

export async function deleteDrawing(id) {
  const isCurrent = id === getState().drawingId;
  const rec = await getDrawing(id).catch(() => null);
  await deleteDrawingRecord(id).catch(() => {});
  forgetHistory(id);
  if (rec) collectGarbage(rec).catch(() => {});
  if (isCurrent) {
    const list = await listDrawings().catch(() => []);
    const next = list.find((d) => d.id !== id);
    const nextRec = next ? await getDrawing(next.id) : null;
    if (nextRec) applyDrawing(nextRec);
    else applyNew();
  }
  refreshDrawings();
}

/** Create a drawing from imported data (used by Open file). */
export async function createDrawingFromData({ name, elements, appState }) {
  await flushSave();
  const now = Date.now();
  const rec = {
    id: 'd_' + randomId(),
    name: name || defaultDrawingName(),
    elements: elements.map(restoreElement).filter(Boolean),
    appState: sanitizeAppState(appState),
    thumbnail: null,
    createdAt: now,
    updatedAt: now,
  };
  try {
    await putDrawing(rec);
  } catch {
    showToast(t('toast.saveFailed'), 'error');
  }
  applyDrawing(rec);
  // regenerate the thumbnail on the next save
  setState({ elements: getState().elements.slice() });
  refreshDrawings();
}
