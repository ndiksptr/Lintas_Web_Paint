// Drawing name (click to rename, F-119), save status (F-113) and the
// "My Drawings" button.

import { useEffect, useRef, useState } from 'react';
import { useStore, setState } from '../scene/store.js';
import { renameDrawing } from '../storage/drawings.js';
import { useT } from '../i18n/index.js';
import { Icon } from './Icons.jsx';

export function DrawingName() {
  const id = useStore((s) => s.drawingId);
  const name = useStore((s) => s.drawingName);
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  const ref = useRef(null);

  useEffect(() => setValue(name), [name]);
  useEffect(() => {
    if (editing) ref.current?.select();
  }, [editing]);

  const commit = () => {
    setEditing(false);
    if (value.trim() && value.trim() !== name) renameDrawing(id, value);
    else setValue(name);
  };

  if (editing) {
    return (
      <input
        ref={ref}
        className="drawing-title-input island"
        value={value}
        aria-label={t('sidebar.rename')}
        onChange={(e) => setValue(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
          if (e.key === 'Escape') {
            setValue(name);
            setEditing(false);
          }
        }}
      />
    );
  }
  return (
    <button
      type="button"
      className="drawing-title"
      title={t('drawing.rename')}
      aria-label={`${name} — ${t('drawing.rename')}`}
      onClick={() => setEditing(true)}
    >
      {name}
    </button>
  );
}

export function SaveStatus() {
  const status = useStore((s) => s.saveStatus);
  const t = useT();
  return (
    <span className={`save-status status-${status}`} role="status" aria-live="polite">
      <span className="dot" aria-hidden="true" />
      {t(`status.${status}`)}
    </span>
  );
}

export default function TopRight() {
  const open = useStore((s) => s.sidebarOpen);
  const t = useT();
  return (
    <div className="top-right">
      <SaveStatus />
      <button
        type="button"
        className={`btn island drawings-btn ${open ? 'is-active' : ''}`}
        aria-expanded={open}
        onClick={() => setState({ sidebarOpen: !open })}
      >
        <Icon name="drawings" size={18} />
        <span className="drawings-btn-label">{t('menu.drawings')}</span>
      </button>
    </div>
  );
}
