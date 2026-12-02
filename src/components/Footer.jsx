// Bottom controls: zoom (F-13..F-15), undo/redo (F-101), help (F-171).

import { useStore, setState } from '../scene/store.js';
import { zoomIn, zoomOut, resetZoom, zoomToFit } from '../scene/actions.js';
import { undo, redo } from '../scene/history.js';
import { useT } from '../i18n/index.js';
import IconButton from './IconButton.jsx';

export default function Footer() {
  const zoom = useStore((s) => s.appState.zoom);
  const canUndo = useStore((s) => s.canUndo);
  const canRedo = useStore((s) => s.canRedo);
  const t = useT();

  return (
    <>
      <div className="footer-left">
        <div className="island zoom-controls">
          <IconButton icon="minus" label={t('zoom.out')} shortcut="Ctrl+−" onClick={zoomOut} tooltip="top" />
          <button
            type="button"
            className="zoom-value"
            onClick={resetZoom}
            aria-label={`${t('zoom.reset')} (${Math.round(zoom * 100)}%)`}
            data-tooltip={`${t('zoom.reset')} — Ctrl+0`}
            data-tooltip-pos="top"
          >
            {Math.round(zoom * 100)}%
          </button>
          <IconButton icon="plus" label={t('zoom.in')} shortcut="Ctrl++" onClick={zoomIn} tooltip="top" />
        </div>
        <div className="island">
          <IconButton icon="fit" label={t('zoom.fit')} shortcut="Shift+1" onClick={zoomToFit} tooltip="top" />
        </div>
        <div className="island history-controls">
          <IconButton icon="undo" label={t('history.undo')} shortcut="Ctrl+Z" onClick={undo} disabled={!canUndo} tooltip="top" />
          <IconButton icon="redo" label={t('history.redo')} shortcut="Ctrl+Shift+Z" onClick={redo} disabled={!canRedo} tooltip="top" />
        </div>
      </div>
      <div className="footer-right">
        <div className="island">
          <IconButton icon="help" label={t('menu.help')} shortcut="?" onClick={() => setState({ dialog: 'help' })} tooltip="top-left" />
        </div>
      </div>
    </>
  );
}
