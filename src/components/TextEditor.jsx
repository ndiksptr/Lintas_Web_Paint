// In-place text editing (F-71, F-72): a textarea placed exactly over the text.

import { useEffect, useRef } from 'react';
import { useStore } from '../scene/store.js';
import { updateEditingText, finishTextEditing } from '../scene/actions.js';
import { FONT_FAMILIES, LINE_HEIGHT, containerTextWidth, LABEL_MAX_WIDTH } from '../scene/text.js';
import { getCenter } from '../scene/geometry.js';
import { themed } from '../renderer/colors.js';
import { LINEAR_TYPES } from '../scene/elements.js';

export default function TextEditor() {
  const id = useStore((s) => s.editingTextId);
  const el = useStore((s) => (s.editingTextId ? s.elements.find((e) => e.id === s.editingTextId) : null));
  const container = useStore((s) => (el && el.containerId ? s.elements.find((e) => e.id === el.containerId) : null));
  const appState = useStore((s) => s.appState);
  const dark = useStore((s) => s.theme === 'dark');
  const ref = useRef(null);

  useEffect(() => {
    const ta = ref.current;
    if (!ta) return;
    // focus after the pointer event that started editing has finished
    const raf = requestAnimationFrame(() => {
      ta.focus({ preventScroll: true });
      ta.setSelectionRange(ta.value.length, ta.value.length);
    });
    return () => cancelAnimationFrame(raf);
  }, [id]);

  if (!el) return null;
  const { zoom, scrollX, scrollY } = appState;
  const lh = el.fontSize * LINE_HEIGHT;
  let left, top, width;
  const bound = container && !LINEAR_TYPES.has(container.type);
  if (bound) {
    const w = containerTextWidth(container);
    const [cx] = getCenter(container);
    left = cx - w / 2;
    width = w;
  } else if (container) {
    width = Math.max(el.width, 40);
    left = el.x + el.width / 2 - width / 2;
    width = Math.min(Math.max(width + el.fontSize, 40), LABEL_MAX_WIDTH + el.fontSize);
    left = el.x + el.width / 2 - width / 2;
  } else {
    left = el.x;
    width = Math.max(el.width, 4) + el.fontSize;
  }
  top = el.y;
  const height = Math.max(el.height, lh);
  const align = container ? 'center' : el.textAlign;

  const style = {
    left: (left + scrollX) * zoom,
    top: (top + scrollY) * zoom,
    width: width * zoom,
    height: height * zoom,
    fontSize: el.fontSize * zoom,
    lineHeight: LINE_HEIGHT,
    fontFamily: FONT_FAMILIES[el.fontFamily] || FONT_FAMILIES.hand,
    color: themed(el.strokeColor, dark),
    textAlign: align,
    opacity: (el.opacity ?? 100) / 100,
    whiteSpace: bound || container ? 'pre-wrap' : 'pre',
    transform: el.angle ? `rotate(${el.angle}rad)` : undefined,
    transformOrigin: 'center center',
  };

  return (
    <textarea
      ref={ref}
      className="text-editor"
      style={style}
      value={el.text}
      spellCheck={false}
      autoCapitalize="off"
      autoCorrect="off"
      wrap={bound ? 'soft' : 'off'}
      onChange={(e) => updateEditingText(e.target.value)}
      onBlur={finishTextEditing}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
          e.preventDefault();
          finishTextEditing();
        }
        if (e.key === 'Tab') {
          e.preventDefault();
          const ta = e.currentTarget;
          const { selectionStart: a, selectionEnd: b, value } = ta;
          updateEditingText(value.slice(0, a) + '    ' + value.slice(b));
          requestAnimationFrame(() => ta.setSelectionRange(a + 4, a + 4));
        }
      }}
    />
  );
}
