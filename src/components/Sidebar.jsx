// "My Drawings" sidebar (F-115..F-120).

import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, setState } from '../scene/store.js';
import {
  newDrawing, openDrawing, renameDrawing, duplicateDrawing, deleteDrawing, refreshDrawings,
} from '../storage/drawings.js';
import { flushSave } from '../storage/autosave.js';
import { localeOf, useT } from '../i18n/index.js';
import { Icon } from './Icons.jsx';
import IconButton from './IconButton.jsx';

function relativeTime(ts, lang) {
  const diff = (ts - Date.now()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(localeOf(lang), { numeric: 'auto' });
  const abs = Math.abs(diff);
  if (abs < 60) return rtf.format(Math.round(diff), 'second');
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
  if (abs < 86400 * 7) return rtf.format(Math.round(diff / 86400), 'day');
  return new Date(ts).toLocaleDateString(localeOf(lang), { day: 'numeric', month: 'short', year: 'numeric' });
}

function DrawingItem({ d, current, lang, t }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(d.name);
  const inputRef = useRef(null);

  useEffect(() => setName(d.name), [d.name]);
  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);

  const commitName = () => {
    setEditing(false);
    if (name.trim() && name.trim() !== d.name) renameDrawing(d.id, name);
    else setName(d.name);
  };

  const askDelete = () =>
    setState({
      confirm: {
        title: t('confirm.deleteTitle'),
        message: t('confirm.deleteMessage', { name: d.name }),
        confirmLabel: t('confirm.delete'),
        danger: true,
        onConfirm: () => deleteDrawing(d.id),
      },
    });

  return (
    <li className={`drawing-item ${current ? 'is-current' : ''}`}>
      <button
        type="button"
        className="drawing-open"
        onClick={() => {
          openDrawing(d.id);
          if (window.innerWidth < 768) setState({ sidebarOpen: false });
        }}
        aria-label={`${t('sidebar.open')}: ${d.name}`}
        aria-current={current ? 'true' : undefined}
        disabled={editing}
      >
        <span className="thumb">
          {d.thumbnail ? <img src={d.thumbnail} alt="" loading="lazy" /> : <Icon name="drawings" size={22} />}
        </span>
      </button>
      <div className="drawing-meta">
        {editing ? (
          <input
            ref={inputRef}
            className="rename-input"
            value={name}
            aria-label={t('sidebar.rename')}
            onChange={(e) => setName(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitName();
              if (e.key === 'Escape') {
                setName(d.name);
                setEditing(false);
              }
            }}
          />
        ) : (
          <span className="drawing-name" title={d.name}>{d.name}</span>
        )}
        <span className="drawing-time">
          {current && <span className="badge">{t('sidebar.current')}</span>}
          {relativeTime(d.updatedAt || d.createdAt || Date.now(), lang)}
        </span>
      </div>
      <div className="drawing-actions">
        <IconButton icon="edit" label={t('sidebar.rename')} onClick={() => setEditing(true)} tooltip="left" size={16} />
        <IconButton icon="copy" label={t('sidebar.duplicate')} onClick={() => duplicateDrawing(d.id)} tooltip="left" size={16} />
        <IconButton icon="trash" label={t('sidebar.delete')} onClick={askDelete} tooltip="left" size={16} className="danger" />
      </div>
    </li>
  );
}

export default function Sidebar() {
  const open = useStore((s) => s.sidebarOpen);
  const drawings = useStore((s) => s.drawings || []);
  const currentId = useStore((s) => s.drawingId);
  const currentName = useStore((s) => s.drawingName);
  const elementsCount = useStore((s) => s.elements.length);
  const lang = useStore((s) => s.lang);
  const t = useT();
  const [query, setQuery] = useState('');
  const closeRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    flushSave().then(refreshDrawings);
    closeRef.current?.focus();
    const onSaved = () => refreshDrawings();
    window.addEventListener('lintas:saved', onSaved);
    return () => window.removeEventListener('lintas:saved', onSaved);
  }, [open]);

  const list = useMemo(() => {
    let l = drawings;
    // show the current drawing even before its first save
    if (currentId && !l.some((d) => d.id === currentId) && elementsCount === 0) {
      l = [{ id: currentId, name: currentName, updatedAt: Date.now(), thumbnail: null, unsaved: true }, ...l];
    }
    const q = query.trim().toLowerCase();
    return q ? l.filter((d) => d.name.toLowerCase().includes(q)) : l;
  }, [drawings, query, currentId, currentName, elementsCount]);

  if (!open) return null;

  return (
    <aside
      className="sidebar island"
      aria-label={t('sidebar.title')}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !e.target.closest('input')) setState({ sidebarOpen: false });
      }}
    >
      <header className="sidebar-header">
        <h2>{t('sidebar.title')}</h2>
        <button type="button" className="btn btn-primary btn-small" onClick={newDrawing}>
          <Icon name="plus" size={16} /> {t('sidebar.new')}
        </button>
        <button
          ref={closeRef}
          type="button"
          className="icon-btn"
          aria-label={t('sidebar.close')}
          onClick={() => setState({ sidebarOpen: false })}
        >
          <Icon name="close" />
        </button>
      </header>
      <div className="search-box">
        <Icon name="search" size={16} />
        <input
          type="search"
          value={query}
          placeholder={t('sidebar.search')}
          aria-label={t('sidebar.search')}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <p className="sidebar-notice" role="note">{t('sidebar.notice')}</p>
      {list.length === 0 ? (
        <p className="sidebar-empty">{query ? t('sidebar.noResults') : t('sidebar.empty')}</p>
      ) : (
        <ul className="drawing-list">
          {list.map((d) => (
            <DrawingItem key={d.id} d={d} current={d.id === currentId} lang={lang} t={t} />
          ))}
        </ul>
      )}
    </aside>
  );
}
