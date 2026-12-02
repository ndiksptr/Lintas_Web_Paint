// Welcome screen on an empty canvas (F-02..F-05), with hand-written hints
// pointing at the toolbar and menus.

import { useStore, setState } from '../scene/store.js';
import { openFileFromDisk } from '../storage/fileFormat.js';
import { useT } from '../i18n/index.js';
import { Icon } from './Icons.jsx';

function Logo() {
  return (
    <svg width="56" height="56" viewBox="0 0 64 64" aria-hidden="true">
      <rect x="5" y="5" width="54" height="54" rx="12" fill="var(--color-primary)" transform="rotate(3.5 32 32)" />
      <g transform="rotate(-45 32 32)" fill="#fff">
        <rect x="21" y="27.2" width="29" height="9.6" rx="1" />
        <path d="M13 32 L21 27.2 L21 36.8 Z" />
      </g>
    </svg>
  );
}

export default function Welcome() {
  const loaded = useStore((s) => s.loaded);
  const empty = useStore((s) => s.elements.length === 0);
  const editing = useStore((s) => !!s.editingTextId);
  const t = useT();
  if (!loaded || !empty || editing) return null;

  return (
    <div className="welcome" aria-live="polite">
      <div className="hint hint-menu" aria-hidden="true">
        <svg width="46" height="60" viewBox="0 0 46 60"><path d="M40 56C18 50 8 34 10 6M10 6l-6 10M10 6l8 9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
        <span>{t('welcome.hintMenu')}</span>
      </div>
      <div className="hint hint-toolbar" aria-hidden="true">
        <svg width="40" height="56" viewBox="0 0 40 56"><path d="M8 54C26 42 30 26 26 4M26 4l-8 8M26 4l6 10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
        <span>{t('welcome.hintToolbar')}</span>
      </div>
      <div className="hint hint-drawings" aria-hidden="true">
        <svg width="46" height="56" viewBox="0 0 46 56"><path d="M6 54C26 48 38 30 36 4M36 4l-8 9M36 4l5 10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
        <span>{t('welcome.hintDrawings')}</span>
      </div>
      <div className="hint hint-help" aria-hidden="true">
        <span>{t('welcome.hintHelp')}</span>
        <svg width="46" height="44" viewBox="0 0 46 44"><path d="M4 4C10 26 24 36 42 38M42 38l-10 3M42 38l-6-8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
      </div>

      <div className="welcome-center">
        <div className="welcome-logo">
          <Logo />
          <h1>Lintas</h1>
        </div>
        <p className="welcome-tagline">{t('app.tagline')}</p>
        <div className="welcome-actions">
          <button type="button" className="welcome-btn" onClick={openFileFromDisk}>
            <Icon name="folder" size={18} />
            <span>{t('welcome.openFile')}</span>
            <kbd>Ctrl+O</kbd>
          </button>
          <button type="button" className="welcome-btn" onClick={() => setState({ sidebarOpen: true })}>
            <Icon name="drawings" size={18} />
            <span>{t('welcome.myDrawings')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
