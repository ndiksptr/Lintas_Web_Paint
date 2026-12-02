// Global keyboard shortcuts (PRD §10) and clipboard events.

import { useEffect } from 'react';
import { getState, setState, showToast } from '../scene/store.js';
import { undo, redo } from '../scene/history.js';
import {
  selectAll, duplicateSelected, groupSelected, ungroupSelected, reorderSelected,
  zoomIn, zoomOut, resetZoom, zoomToFit, toggleGrid, toggleTheme, deleteSelected,
  nudgeSelected, toggleToolLock, copySelectionToClipboard, cutSelectionToClipboard, handlePaste,
  getSelectedElements,
} from '../scene/actions.js';
import { controller, selectTool } from '../tools/controller.js';
import { TOOL_BY_KEY } from '../tools/toolList.js';
import { saveToFile, openFileFromDisk } from '../storage/fileFormat.js';
import { copyPNGToClipboard } from '../storage/export.js';
import { t } from '../i18n/index.js';

function isTyping(target) {
  return !!target?.closest?.('input, textarea, select, [contenteditable="true"]');
}

export async function copySceneAsPNG() {
  const s = getState();
  const selected = getSelectedElements(s);
  const ids = new Set(selected.map((e) => e.id));
  const elements = selected.length
    ? s.elements.filter((e) => ids.has(e.id) || (e.containerId && ids.has(e.containerId)))
    : s.elements;
  if (!elements.length) return;
  try {
    await copyPNGToClipboard(elements, {
      scale: 2,
      background: s.appState.viewBackgroundColor,
      dark: s.theme === 'dark',
    });
    showToast(t('toast.copiedPng'), 'success');
  } catch {
    showToast(t('toast.copyFailed'), 'error');
  }
}

function onKeyDown(e) {
  if (isTyping(e.target)) return;
  const s = getState();
  if (s.dialog || s.confirm) return; // dialogs handle their own keys
  const mod = e.ctrlKey || e.metaKey;
  const key = e.key.toLowerCase();
  const handled = () => e.preventDefault();

  if (e.code === 'Space' && !mod) {
    if (!e.repeat) controller.setSpace(true);
    handled();
    return;
  }

  if (mod) {
    if (e.code === 'KeyZ') { handled(); e.shiftKey ? redo() : undo(); return; }
    if (e.code === 'KeyY') { handled(); redo(); return; }
    if (e.code === 'KeyA') { handled(); selectAll(); return; }
    if (e.code === 'KeyD') { handled(); duplicateSelected(); return; }
    if (e.code === 'KeyG') { handled(); e.shiftKey ? ungroupSelected() : groupSelected(); return; }
    if (e.code === 'KeyS') { handled(); saveToFile(); return; }
    if (e.code === 'KeyO') { handled(); openFileFromDisk(); return; }
    if (e.code === 'KeyE' && e.shiftKey) { handled(); setState({ dialog: 'export', menuOpen: false }); return; }
    if (e.code === 'KeyC' && e.shiftKey) { handled(); copySceneAsPNG(); return; }
    if (e.code === 'BracketRight') { handled(); reorderSelected(e.shiftKey ? 'front' : 'forward'); return; }
    if (e.code === 'BracketLeft') { handled(); reorderSelected(e.shiftKey ? 'back' : 'backward'); return; }
    if (key === '=' || key === '+' || e.code === 'NumpadAdd') { handled(); zoomIn(); return; }
    if (key === '-' || e.code === 'NumpadSubtract') { handled(); zoomOut(); return; }
    if (key === '0' || e.code === 'Digit0' || e.code === 'Numpad0') { handled(); resetZoom(); return; }
    if (e.code === 'Quote') { handled(); toggleGrid(); return; }
    return; // Ctrl+C / X / V go through the clipboard events
  }

  if (e.shiftKey && e.altKey && e.code === 'KeyD') { handled(); toggleTheme(); return; }
  if (e.shiftKey && e.code === 'Digit1') { handled(); zoomToFit(); return; }
  if (e.key === '?') { handled(); setState({ dialog: 'help', menuOpen: false }); return; }

  if (key === 'escape') {
    if (s.menuOpen) { setState({ menuOpen: false }); return; }
    controller.escape();
    return;
  }
  if (key === 'enter') {
    if (controller.enter()) handled();
    return;
  }
  if (key === 'delete' || key === 'backspace') {
    handled();
    deleteSelected();
    return;
  }
  const arrows = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] };
  if (arrows[key]) {
    const step = e.shiftKey ? 5 : 1;
    if (nudgeSelected(arrows[key][0] * step, arrows[key][1] * step)) handled();
    return;
  }
  if (e.altKey || e.shiftKey || e.repeat) return;
  if (key === 'q') { toggleToolLock(); return; }
  const tool = TOOL_BY_KEY.get(key);
  if (tool) {
    handled();
    selectTool(tool);
  }
}

function onKeyUp(e) {
  if (e.code === 'Space') controller.setSpace(false);
}

function canUseClipboard(e) {
  const s = getState();
  return !isTyping(e.target) && !s.dialog && !s.confirm && !s.editingTextId;
}

function onCopy(e) {
  if (canUseClipboard(e)) copySelectionToClipboard(e);
}
function onCut(e) {
  if (canUseClipboard(e)) cutSelectionToClipboard(e);
}
function onPaste(e) {
  if (canUseClipboard(e)) handlePaste(e);
}
function onBlur() {
  controller.setSpace(false);
}

export function useKeyboard() {
  useEffect(() => {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('copy', onCopy);
    document.addEventListener('cut', onCut);
    document.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('copy', onCopy);
      document.removeEventListener('cut', onCut);
      document.removeEventListener('paste', onPaste);
    };
  }, []);
}
