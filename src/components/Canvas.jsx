import { useEffect, useRef } from 'react';
import { useStore, getState, setState } from '../scene/store.js';
import { renderScene } from '../renderer/renderScene.js';
import { drawOverlay } from '../renderer/overlay.js';
import { setRenderer, requestRender } from '../renderer/scheduler.js';
import { transient } from '../scene/transient.js';
import { controller, toScene } from '../tools/controller.js';
import { insertImageFiles } from '../scene/actions.js';
import { importLintasFile, isLintasFile } from '../storage/fileFormat.js';
import { useT } from '../i18n/index.js';

const RENDER_KEYS = ['elements', 'appState', 'selectedIds', 'editingTextId', 'editingLinearId', 'theme', 'multiPointActive'];

export default function Canvas() {
  const ref = useRef(null);
  const t = useT();

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    let width = 0, height = 0, dpr = 1;

    const resize = () => {
      dpr = window.devicePixelRatio || 1;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
      setState({ viewport: { width, height } });
      requestRender();
    };

    const render = () => {
      const s = getState();
      const skip = s.editingTextId ? new Set([s.editingTextId]) : null;
      renderScene(ctx, {
        elements: s.elements,
        appState: s.appState,
        width,
        height,
        dpr,
        dark: s.theme === 'dark',
        skipIds: skip,
        fadedIds: transient.eraseIds.size ? transient.eraseIds : null,
        overlay: (c, byId) => drawOverlay(c, s, byId),
      });
    };

    setRenderer(render);
    controller.attach(canvas);
    resize();
    window.addEventListener('resize', resize);
    const unsub = useStore.subscribe((s, prev) => {
      if (RENDER_KEYS.some((k) => s[k] !== prev[k])) requestRender();
    });
    return () => {
      unsub();
      window.removeEventListener('resize', resize);
      controller.detach();
      setRenderer(null);
    };
  }, []);

  const onDragOver = (e) => {
    if ([...e.dataTransfer.types].includes('Files')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    }
  };

  const onDrop = (e) => {
    const files = [...(e.dataTransfer?.files || [])];
    if (!files.length) return;
    e.preventDefault();
    const lintas = files.find((f) => isLintasFile(f));
    if (lintas) {
      importLintasFile(lintas);
      return;
    }
    const images = files.filter((f) => f.type.startsWith('image/'));
    if (images.length) {
      const r = ref.current.getBoundingClientRect();
      insertImageFiles(images, toScene([e.clientX - r.left, e.clientY - r.top]));
    }
  };

  return (
    <canvas
      ref={ref}
      className="canvas"
      aria-label={t('app.canvas')}
      onDragOver={onDragOver}
      onDrop={onDrop}
    />
  );
}
