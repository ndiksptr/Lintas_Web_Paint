// Central app state (Zustand). Canvas rendering reads from here directly,
// React components subscribe to the slices they need.

import { create } from 'zustand';
import { DEFAULT_ITEM } from './elements.js';
import { prefs } from '../storage/prefs.js';

export const DEFAULT_APP_STATE = {
  viewBackgroundColor: '#ffffff',
  scrollX: 0,
  scrollY: 0,
  zoom: 1,
  gridMode: false,
};

function initialTheme() {
  const saved = prefs.get('theme');
  if (saved === 'dark' || saved === 'light') return saved;
  try {
    return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function initialItem() {
  const saved = prefs.getJSON('defaults');
  return saved && typeof saved === 'object' ? { ...DEFAULT_ITEM, ...saved } : { ...DEFAULT_ITEM };
}

export const useStore = create(() => ({
  // current drawing
  drawingId: null,
  drawingName: '',
  createdAt: 0,
  loaded: false,
  elements: [],
  appState: { ...DEFAULT_APP_STATE },

  // editor
  tool: 'selection',
  toolLocked: false,
  selectedIds: {},
  editingTextId: null,
  editingLinearId: null,
  currentItem: initialItem(),
  multiPointActive: false,

  // ui
  theme: initialTheme(),
  lang: prefs.get('lang') === 'id' ? 'id' : 'en',
  sidebarOpen: false,
  drawings: [],
  menuOpen: false,
  dialog: null,
  confirm: null,
  saveStatus: 'saved',
  toast: null,
  storageWarning: null,
  updateAvailable: null,
  viewport: { width: window.innerWidth, height: window.innerHeight },
  canUndo: false,
  canRedo: false,
}));

export const getState = () => useStore.getState();
export const setState = (patch) => useStore.setState(patch);

export function getSelectedElements(state = getState()) {
  const sel = state.selectedIds;
  return state.elements.filter((e) => sel[e.id]);
}

export function selectionMap(ids) {
  const map = {};
  for (const id of ids) map[id] = true;
  return map;
}

let toastTimer = null;
export function showToast(message, kind = 'info', ms = 3500) {
  clearTimeout(toastTimer);
  setState({ toast: { message, kind, id: Date.now() } });
  if (ms) toastTimer = setTimeout(() => setState({ toast: null }), ms);
}
