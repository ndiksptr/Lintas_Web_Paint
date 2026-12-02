import { useRef } from 'react';
import { Icon } from './Icons.jsx';

/**
 * Icon button with an ARIA label and a tooltip showing name + shortcut (F-33).
 * On touch screens it reacts on pointer-up, so quick taps right after drawing
 * are never swallowed by the browser's double-tap detection.
 */
export default function IconButton({
  icon, label, shortcut, active, onClick, className = '', tooltip = 'bottom', keyHint, disabled, size, ...rest
}) {
  const tip = shortcut ? `${label} — ${shortcut}` : label;
  const touch = useRef({ x: 0, y: 0, handled: false });

  return (
    <button
      type="button"
      className={`icon-btn ${active ? 'is-active' : ''} ${className}`}
      aria-label={tip}
      aria-pressed={active === undefined ? undefined : !!active}
      data-tooltip={tip}
      data-tooltip-pos={tooltip}
      onPointerDown={(e) => {
        touch.current.x = e.clientX;
        touch.current.y = e.clientY;
      }}
      onPointerUp={(e) => {
        if (e.pointerType === 'mouse' || disabled || !onClick) return;
        if (Math.hypot(e.clientX - touch.current.x, e.clientY - touch.current.y) > 10) return;
        touch.current.handled = true;
        setTimeout(() => (touch.current.handled = false), 500);
        onClick(e);
      }}
      onClick={(e) => {
        if (touch.current.handled) {
          touch.current.handled = false;
          return;
        }
        onClick?.(e);
      }}
      disabled={disabled}
      {...rest}
    >
      <Icon name={icon} size={size} />
      {keyHint && <span className="key-hint" aria-hidden="true">{keyHint}</span>}
    </button>
  );
}
