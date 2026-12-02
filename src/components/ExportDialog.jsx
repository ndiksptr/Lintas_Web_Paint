// Export dialog with preview and options (F-132..F-135).

import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, setState, getState, showToast } from '../scene/store.js';
import {
  renderToCanvas, exportPNGBlob, exportSVG, downloadBlob, safeFileName, copyPNGToClipboard,
} from '../storage/export.js';
import { useT } from '../i18n/index.js';
import Modal from './Modal.jsx';
import { Icon } from './Icons.jsx';

function Toggle({ label, checked, onChange, disabled }) {
  return (
    <label className={`toggle ${disabled ? 'is-disabled' : ''}`}>
      <span>{label}</span>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="switch" aria-hidden="true" />
    </label>
  );
}

export default function ExportDialog() {
  const t = useT();
  const elements = useStore((s) => s.elements);
  const selectedIds = useStore((s) => s.selectedIds);
  const theme = useStore((s) => s.theme);
  const bg = useStore((s) => s.appState.viewBackgroundColor);
  const hasSelection = Object.keys(selectedIds).length > 0;

  const [withBackground, setWithBackground] = useState(true);
  const [dark, setDark] = useState(theme === 'dark');
  const [onlySelected, setOnlySelected] = useState(hasSelection);
  const [scale, setScale] = useState(2);
  const previewRef = useRef(null);

  const target = useMemo(() => {
    if (!onlySelected || !hasSelection) return elements;
    return elements.filter((e) => selectedIds[e.id] || (e.containerId && selectedIds[e.containerId]));
  }, [elements, selectedIds, onlySelected, hasSelection]);

  const opts = { scale, transparent: !withBackground, dark, background: bg };

  useEffect(() => {
    const box = previewRef.current;
    if (!box) return;
    box.innerHTML = '';
    if (!target.length) return;
    const canvas = renderToCanvas(target, { ...opts, scale: 1, maxSize: 560 });
    canvas.className = 'export-preview-canvas';
    box.appendChild(canvas);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, withBackground, dark, bg]);

  const name = safeFileName(getState().drawingName);

  const savePNG = async () => {
    downloadBlob(await exportPNGBlob(target, opts), `${name}.png`);
  };
  const saveSVG = async () => {
    const svg = await exportSVG(target, opts);
    downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), `${name}.svg`);
  };
  const copy = async () => {
    try {
      await copyPNGToClipboard(target, opts);
      showToast(t('toast.copiedPng'), 'success');
    } catch {
      showToast(t('toast.copyFailed'), 'error');
    }
  };

  return (
    <Modal title={t('export.title')} onClose={() => setState({ dialog: null })} className="export-dialog" closeLabel={t('export.close')}>
      <div className="export-layout">
        <div className={`export-preview ${withBackground ? '' : 'checker'}`} ref={previewRef}>
          {!target.length && <p className="muted">{t('export.empty')}</p>}
        </div>
        <div className="export-options">
          <Toggle label={t('export.background')} checked={withBackground} onChange={setWithBackground} />
          <Toggle label={t('export.dark')} checked={dark} onChange={setDark} />
          <Toggle label={t('export.onlySelected')} checked={onlySelected && hasSelection} onChange={setOnlySelected} disabled={!hasSelection} />
          <div className="scale-row" role="radiogroup" aria-label={t('export.scale')}>
            <span>{t('export.scale')}</span>
            <div className="segmented">
              {[1, 2, 3].map((s) => (
                <button key={s} type="button" role="radio" aria-checked={scale === s} className={scale === s ? 'is-active' : ''} onClick={() => setScale(s)}>
                  {s}×
                </button>
              ))}
            </div>
          </div>
          <div className="export-buttons">
            <button type="button" className="btn btn-primary" onClick={savePNG} disabled={!target.length} data-autofocus>
              <Icon name="save" size={18} /> {t('export.png')}
            </button>
            <button type="button" className="btn" onClick={saveSVG} disabled={!target.length}>
              <Icon name="save" size={18} /> {t('export.svg')}
            </button>
            <button type="button" className="btn" onClick={copy} disabled={!target.length}>
              <Icon name="copy" size={18} /> {t('export.copy')}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
