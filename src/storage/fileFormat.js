// .lintas files (F-130, F-131, F-136, F-137): JSON with images embedded as data URLs.

import { getState, showToast } from '../scene/store.js';
import { ELEMENT_TYPES } from '../scene/elements.js';
import { collectFiles, addImageFromDataURL } from './images.js';
import { downloadBlob, safeFileName } from './export.js';
import { createDrawingFromData } from './drawings.js';
import { t } from '../i18n/index.js';

export const FILE_EXTENSION = '.lintas';
export const FILE_VERSION = 1;

export async function serializeDrawing() {
  const s = getState();
  const elements = s.elements.filter((e) => !e.isDeleted);
  return {
    type: 'lintas',
    version: FILE_VERSION,
    source: window.location.origin,
    name: s.drawingName,
    elements,
    appState: {
      viewBackgroundColor: s.appState.viewBackgroundColor,
      scrollX: s.appState.scrollX,
      scrollY: s.appState.scrollY,
      zoom: s.appState.zoom,
      gridMode: s.appState.gridMode,
    },
    files: await collectFiles(elements),
  };
}

export async function saveToFile() {
  const data = await serializeDrawing();
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  downloadBlob(blob, safeFileName(getState().drawingName) + FILE_EXTENSION);
  showToast(t('toast.savedFile'), 'success');
}

export class LintasFileError extends Error {}

/** Parse and validate the text of a .lintas file. Throws LintasFileError. */
export function parseLintasFile(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new LintasFileError('not json');
  }
  if (!data || typeof data !== 'object' || data.type !== 'lintas') throw new LintasFileError('wrong type');
  if (typeof data.version !== 'number' || data.version < 1) throw new LintasFileError('bad version');
  if (!Array.isArray(data.elements)) throw new LintasFileError('no elements');
  const elements = data.elements.filter(
    (e) => e && typeof e === 'object' && ELEMENT_TYPES.includes(e.type) && !e.isDeleted,
  );
  if (data.elements.length && !elements.length) throw new LintasFileError('no valid elements');
  const files = {};
  if (data.files && typeof data.files === 'object') {
    for (const [id, f] of Object.entries(data.files)) {
      if (f && typeof f.dataURL === 'string' && f.dataURL.startsWith('data:image/')) {
        files[id] = { mimeType: typeof f.mimeType === 'string' ? f.mimeType : undefined, dataURL: f.dataURL };
      }
    }
  }
  return {
    name: typeof data.name === 'string' ? data.name.slice(0, 200) : '',
    elements,
    appState: data.appState && typeof data.appState === 'object' ? data.appState : {},
    files,
  };
}

export function isLintasFile(file) {
  return file.name?.toLowerCase().endsWith(FILE_EXTENSION) || file.type === 'application/json';
}

export async function importLintasFile(file) {
  let parsed;
  try {
    parsed = parseLintasFile(await file.text());
  } catch {
    showToast(t('toast.fileError'), 'error', 6000);
    return false;
  }
  for (const [id, f] of Object.entries(parsed.files)) {
    await addImageFromDataURL(id, f.dataURL, f.mimeType).catch(() => {});
  }
  const name = parsed.name || file.name.replace(/\.[^.]+$/, '');
  await createDrawingFromData({ name, elements: parsed.elements, appState: parsed.appState });
  showToast(t('toast.opened', { name }), 'success');
  return true;
}

export function openFileFromDisk() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.lintas,application/json';
  input.onchange = () => {
    const f = input.files?.[0];
    if (f) importLintasFile(f);
  };
  input.click();
}

