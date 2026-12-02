// Hamburger menu, top left (PRD §6.12). Arrow keys move between items.

import { useEffect, useRef } from 'react';
import { useStore, setState } from '../scene/store.js';
import { toggleTheme, toggleGrid, setLang, setCanvasBackground, clearCanvas } from '../scene/actions.js';
import { newDrawing } from '../storage/drawings.js';
import { saveToFile, openFileFromDisk } from '../storage/fileFormat.js';
import { copySceneAsPNG } from '../hooks/useKeyboard.js';
import { CANVAS_COLORS } from '../scene/elements.js';
import { LANGUAGES, useT } from '../i18n/index.js';
import { Icon } from './Icons.jsx';
import ColorPicker from './ColorPicker.jsx';

function MenuItem({ icon, label, shortcut, onClick, danger, checked }) {
  return (
    <button
      type="button"
      role={checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
      aria-checked={checked === undefined ? undefined : checked}
      className={`menu-item ${danger ? 'danger' : ''}`}
      onClick={onClick}
    >
      <Icon name={icon} size={18} />
      <span className="menu-label">{label}</span>
      {checked !== undefined && <span className={`switch ${checked ? 'on' : ''}`} aria-hidden="true" />}
      {shortcut && <kbd>{shortcut}</kbd>}
    </button>
  );
}

export default function MainMenu() {
  const open = useStore((s) => s.menuOpen);
  const theme = useStore((s) => s.theme);
  const lang = useStore((s) => s.lang);
  const grid = useStore((s) => s.appState.gridMode);
  const bg = useStore((s) => s.appState.viewBackgroundColor);
  const t = useT();
  const ref = useRef(null);
  const btnRef = useRef(null);

  const close = () => setState({ menuOpen: false });
  const run = (fn) => () => {
    close();
    fn();
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target) && !btnRef.current.contains(e.target)) close();
    };
    document.addEventListener('pointerdown', onDown);
    const first = ref.current?.querySelector('[role^="menuitem"]');
    first?.focus();
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const onKeyDown = (e) => {
    const items = [...ref.current.querySelectorAll('[role^="menuitem"], .menu-lang button')];
    const i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      items[(i + 1) % items.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      items[(i - 1 + items.length) % items.length]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      items[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      items[items.length - 1]?.focus();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
      btnRef.current?.focus();
    }
  };

  return (
    <div className="main-menu">
      <button
        ref={btnRef}
        type="button"
        className={`icon-btn island menu-trigger ${open ? 'is-active' : ''}`}
        aria-label={t('menu.open')}
        aria-haspopup="menu"
        aria-expanded={open}
        data-tooltip={t('menu.open')}
        onClick={() => setState({ menuOpen: !open })}
      >
        <Icon name="menu" />
      </button>
      {open && (
        <div ref={ref} className="menu-dropdown island" role="menu" aria-label={t('menu.open')} onKeyDown={onKeyDown}>
          <MenuItem icon="filePlus" label={t('menu.new')} onClick={run(newDrawing)} />
          <MenuItem icon="drawings" label={t('menu.drawings')} onClick={run(() => setState({ sidebarOpen: true }))} />
          <MenuItem icon="folder" label={t('menu.openFile')} shortcut="Ctrl+O" onClick={run(openFileFromDisk)} />
          <MenuItem icon="save" label={t('menu.saveFile')} shortcut="Ctrl+S" onClick={run(saveToFile)} />
          <MenuItem icon="export" label={t('menu.export')} shortcut="Ctrl+Shift+E" onClick={run(() => setState({ dialog: 'export' }))} />
          <MenuItem icon="copy" label={t('menu.copyPng')} shortcut="Ctrl+Shift+C" onClick={run(copySceneAsPNG)} />
          <MenuItem icon="help" label={t('menu.help')} shortcut="?" onClick={run(() => setState({ dialog: 'help' }))} />
          <MenuItem
            icon="trashClear"
            label={t('menu.clear')}
            danger
            onClick={run(() =>
              setState({
                confirm: {
                  title: t('confirm.clearTitle'),
                  message: t('confirm.clearMessage'),
                  confirmLabel: t('confirm.clear'),
                  danger: true,
                  onConfirm: clearCanvas,
                },
              }),
            )}
          />
          <div className="menu-sep" role="separator" />
          <div className="menu-group">
            <div className="menu-group-label">
              <Icon name="globe" size={18} />
              <span>{t('menu.language')}</span>
            </div>
            <div className="menu-lang" role="radiogroup" aria-label={t('menu.language')}>
              {Object.entries(LANGUAGES).map(([code, l]) => (
                <button
                  key={code}
                  type="button"
                  role="radio"
                  aria-checked={lang === code}
                  className={lang === code ? 'is-active' : ''}
                  onClick={() => setLang(code)}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>
          <MenuItem icon={theme === 'dark' ? 'moon' : 'sun'} label={t('menu.darkMode')} shortcut="Shift+Alt+D" checked={theme === 'dark'} onClick={toggleTheme} />
          <MenuItem icon="grid" label={t('menu.grid')} shortcut="Ctrl+'" checked={grid} onClick={toggleGrid} />
          <div className="menu-sep" role="separator" />
          <div className="menu-group">
            <div className="menu-group-label">
              <Icon name="palette" size={18} />
              <span>{t('menu.canvasBg')}</span>
            </div>
            <ColorPicker colors={CANVAS_COLORS} value={bg} onChange={setCanvasBackground} label={t('menu.canvasBg')} />
          </div>
        </div>
      )}
    </div>
  );
}
