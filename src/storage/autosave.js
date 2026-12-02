// Autosave (F-111..F-113, F-121, F-122).
// Changes are saved to IndexedDB 400 ms after the last edit. When the tab is
// hidden or closed the save happens right away, and a synchronous copy is
// written to localStorage as a safety net in case IndexedDB can't finish.

import { useStore, getState, setState, showToast } from '../scene/store.js';
import { putDrawing, isDBAvailable } from './db.js';
import { makeThumbnail } from './export.js';
import { syncZIndex } from '../scene/ops.js';
import { prefs } from './prefs.js';
import { t } from '../i18n/index.js';

const DEBOUNCE = 400;
let timer = null;
let dirty = false;
let savingPromise = null;
let last = { elements: null, appState: null, name: null, id: null };
let lastThumbnail = { elements: null, value: null };
const persisted = new Set(); // drawing ids known to exist in the DB
let lastUpdatedAt = 0;
let persistRequested = false;

export function markPersisted(id, updatedAt) {
  persisted.add(id);
  lastUpdatedAt = updatedAt || 0;
}

/** Remember the loaded state as "saved" so loading doesn't trigger a save. */
export function markClean() {
  const s = getState();
  last = { elements: s.elements, appState: s.appState, name: s.drawingName, id: s.drawingId };
  lastThumbnail = { elements: null, value: null };
  dirty = false;
  clearTimeout(timer);
  setState({ saveStatus: 'saved' });
}

function pickAppState(a) {
  return {
    viewBackgroundColor: a.viewBackgroundColor,
    scrollX: a.scrollX,
    scrollY: a.scrollY,
    zoom: a.zoom,
    gridMode: a.gridMode,
  };
}

function buildRecord() {
  const s = getState();
  const contentChanged = s.elements !== last.elements || s.drawingName !== last.name;
  const updatedAt = contentChanged || !lastUpdatedAt ? Date.now() : lastUpdatedAt;
  let thumbnail = lastThumbnail.value;
  if (lastThumbnail.elements !== s.elements || s.appState.viewBackgroundColor !== lastThumbnail.bg) {
    thumbnail = makeThumbnail(s.elements, s.appState.viewBackgroundColor);
    lastThumbnail = { elements: s.elements, value: thumbnail, bg: s.appState.viewBackgroundColor };
  }
  return {
    record: {
      id: s.drawingId,
      name: s.drawingName,
      elements: syncZIndex(s.elements),
      appState: pickAppState(s.appState),
      thumbnail,
      createdAt: s.createdAt,
      updatedAt,
    },
    snapshot: { elements: s.elements, appState: s.appState, name: s.drawingName, id: s.drawingId },
  };
}

async function save() {
  if (!dirty) return;
  const s = getState();
  if (!s.drawingId) return;
  // don't create database entries for drawings that were never drawn on
  if (!s.elements.length && !persisted.has(s.drawingId)) {
    dirty = false;
    last = { elements: s.elements, appState: s.appState, name: s.drawingName, id: s.drawingId };
    setState({ saveStatus: 'saved' });
    return;
  }
  if (!isDBAvailable()) {
    setState({ saveStatus: 'error' });
    return;
  }
  dirty = false;
  const { record, snapshot } = buildRecord();
  try {
    await putDrawing(record);
    persisted.add(record.id);
    lastUpdatedAt = record.updatedAt;
    last = snapshot;
    prefs.set('lastDrawingId', record.id);
    prefs.set('pending', null);
    if (!dirty) setState({ saveStatus: 'saved' });
    requestPersistence();
    window.dispatchEvent(new CustomEvent('lintas:saved'));
  } catch (err) {
    dirty = true;
    setState({ saveStatus: 'error' });
    const quota = err && (err.name === 'QuotaExceededError' || /quota/i.test(err.message || ''));
    showToast(t(quota ? 'toast.quota' : 'toast.saveFailed'), 'error', 6000);
  }
}

function runSave() {
  clearTimeout(timer);
  timer = null;
  savingPromise = (savingPromise || Promise.resolve()).then(save);
  return savingPromise;
}

/** Save immediately if anything is pending. */
export function flushSave() {
  if (!dirty) return savingPromise || Promise.resolve();
  return runSave();
}

function onChange(state) {
  if (!state.loaded || !state.drawingId) return;
  if (state.drawingId !== last.id) return; // a different drawing was just loaded
  if (state.elements === last.elements && state.appState === last.appState && state.drawingName === last.name) return;
  // mid-gesture changes are saved too, they are just debounced
  dirty = true;
  if (getState().saveStatus !== 'saving') setState({ saveStatus: 'saving' });
  clearTimeout(timer);
  timer = setTimeout(runSave, DEBOUNCE);
}

/** Synchronous emergency copy for sudden tab closes. */
function writeEmergencyCopy() {
  if (!dirty) return;
  const s = getState();
  if (!s.drawingId || (!s.elements.length && !persisted.has(s.drawingId))) return;
  prefs.setJSON('pending', {
    id: s.drawingId,
    name: s.drawingName,
    elements: s.elements,
    appState: pickAppState(s.appState),
    createdAt: s.createdAt,
    updatedAt: Date.now(),
  });
}

export function readEmergencyCopy() {
  const p = prefs.getJSON('pending');
  return p && p.id && Array.isArray(p.elements) ? p : null;
}

export function clearEmergencyCopy() {
  prefs.set('pending', null);
}

export function requestPersistence() {
  if (persistRequested) return;
  persistRequested = true;
  try {
    navigator.storage?.persist?.().catch(() => {});
  } catch {
    /* ignore */
  }
}

export function startAutosave() {
  const unsub = useStore.subscribe(onChange);
  const onHide = () => {
    if (document.visibilityState === 'hidden') {
      writeEmergencyCopy();
      flushSave();
    }
  };
  const onPageHide = () => {
    writeEmergencyCopy();
    flushSave();
  };
  document.addEventListener('visibilitychange', onHide);
  window.addEventListener('pagehide', onPageHide);
  window.addEventListener('beforeunload', onPageHide);
  return () => {
    unsub();
    document.removeEventListener('visibilitychange', onHide);
    window.removeEventListener('pagehide', onPageHide);
    window.removeEventListener('beforeunload', onPageHide);
  };
}
