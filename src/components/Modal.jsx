// Accessible modal dialog: Esc / backdrop closes, focus stays inside.

import { useEffect, useRef } from 'react';
import { Icon } from './Icons.jsx';

export default function Modal({ title, onClose, children, className = '', closeLabel = 'Close' }) {
  const ref = useRef(null);

  useEffect(() => {
    const prev = document.activeElement;
    const el = ref.current;
    const focusable = el.querySelector('[data-autofocus]') || el.querySelector('button, [href], input, select, textarea');
    focusable?.focus();
    return () => prev?.focus?.();
  }, []);

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = [...ref.current.querySelectorAll('button:not([disabled]), [href], input, select, textarea')];
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={ref}
        className={`modal island ${className}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onKeyDown={onKeyDown}
      >
        <header className="modal-header">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" aria-label={closeLabel} onClick={onClose}>
            <Icon name="close" />
          </button>
        </header>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}
