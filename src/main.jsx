import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles/app.css';
import { setState, showToast } from './scene/store.js';
import { loadInitial } from './storage/drawings.js';
import { startAutosave } from './storage/autosave.js';
import { importLintasFile } from './storage/fileFormat.js';
import { clearMeasureCache } from './scene/text.js';
import { requestRender } from './renderer/scheduler.js';
import { t } from './i18n/index.js';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

async function boot() {
  // wait (briefly) for the handwriting font so text is measured correctly
  try {
    await Promise.race([
      document.fonts.load('20px "Lintas Hand"'),
      new Promise((r) => setTimeout(r, 1500)),
    ]);
  } catch {
    /* ignore */
  }
  clearMeasureCache();
  await loadInitial();
  startAutosave();
  requestRender();

  document.fonts?.ready.then(() => {
    clearMeasureCache();
    requestRender();
  });

  // opened as an installed PWA with a .lintas file
  if ('launchQueue' in window) {
    window.launchQueue.setConsumer(async (params) => {
      for (const handle of params.files || []) {
        const file = await handle.getFile();
        await importLintasFile(file);
      }
    });
  }
}

boot();

// Debug helper for testing: open the app with ?debug to inspect the state.
if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) {
  import('./scene/store.js').then(({ getState }) => {
    window.__lintasDebug = () => {
      const s = getState();
      return {
        id: s.drawingId,
        name: s.drawingName,
        elements: s.elements.map((e) => ({
          id: e.id, type: e.type, x: Math.round(e.x), y: Math.round(e.y),
          w: Math.round(e.width), h: Math.round(e.height), text: e.text || undefined,
          sb: e.startBinding?.elementId, eb: e.endBinding?.elementId, c: e.containerId || undefined,
          pts: e.points ? e.points.length : undefined, seed: e.seed,
        })),
      };
    };
  });
}

// Service worker: offline support (PWA) with an "update available" prompt.
if (import.meta.env.PROD) {
  import('virtual:pwa-register').then(({ registerSW }) => {
    const update = registerSW({
      onNeedRefresh() {
        setState({ updateAvailable: () => update(true) });
      },
      onOfflineReady() {
        showToast(t('toast.offlineReady'), 'success');
      },
    });
  });
}
