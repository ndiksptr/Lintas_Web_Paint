// Text measuring and wrapping for canvas text.

export const FONT_FAMILIES = {
  hand: '"Lintas Hand", "Segoe Print", "Comic Sans MS", cursive',
  normal: 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  code: 'ui-monospace, "Cascadia Code", "SF Mono", Menlo, Consolas, "Courier New", monospace',
};

export const LINE_HEIGHT = 1.25;
export const BOUND_TEXT_PADDING = 6;

export function fontString(el) {
  return `${el.fontSize}px ${FONT_FAMILIES[el.fontFamily] || FONT_FAMILIES.hand}`;
}

let measureCtx = null;
function ctx() {
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
  return measureCtx;
}

const widthCache = new Map();
export function measureLine(line, font) {
  const key = font + '\u0000' + line;
  let w = widthCache.get(key);
  if (w === undefined) {
    const c = ctx();
    c.font = font;
    w = c.measureText(line).width;
    if (widthCache.size > 5000) widthCache.clear();
    widthCache.set(key, w);
  }
  return w;
}

/** Call after a web font finished loading so sizes are measured again. */
export function clearMeasureCache() {
  widthCache.clear();
}

export function measureText(text, font, fontSize) {
  const lines = text.split('\n');
  let width = 0;
  for (const l of lines) width = Math.max(width, measureLine(l, font));
  return { width: Math.ceil(width), height: Math.ceil(lines.length * fontSize * LINE_HEIGHT) };
}

/** Wrap text to a maximum width, breaking long words when needed. */
export function wrapText(text, font, maxWidth) {
  if (maxWidth <= 0) return text;
  const out = [];
  for (const para of text.split('\n')) {
    if (measureLine(para, font) <= maxWidth) {
      out.push(para);
      continue;
    }
    const words = para.split(/(\s+)/);
    let line = '';
    for (const word of words) {
      const candidate = line + word;
      if (measureLine(candidate, font) <= maxWidth) {
        line = candidate;
        continue;
      }
      if (line.trim()) out.push(line.trimEnd());
      line = word.trimStart();
      // break a single word that is too long
      while (measureLine(line, font) > maxWidth && line.length > 1) {
        let i = line.length - 1;
        while (i > 1 && measureLine(line.slice(0, i), font) > maxWidth) i--;
        out.push(line.slice(0, i));
        line = line.slice(i);
      }
    }
    out.push(line);
  }
  return out.join('\n');
}

/** Width available for text inside a container shape. */
export function containerTextWidth(container) {
  const w = Math.abs(container.width);
  const usable = container.type === 'ellipse' ? w * 0.707 : container.type === 'diamond' ? w * 0.5 : w;
  return Math.max(12, usable - BOUND_TEXT_PADDING * 2);
}

/** Height available for text inside a container shape. */
export function containerTextHeight(container) {
  const h = Math.abs(container.height);
  const usable = container.type === 'ellipse' ? h * 0.707 : container.type === 'diamond' ? h * 0.5 : h;
  return Math.max(12, usable - BOUND_TEXT_PADDING * 2);
}

export const LABEL_MAX_WIDTH = 260;

/** Lines actually drawn for a text element (bound text gets wrapped). */
export function getTextLines(el, container) {
  if (!container) return el.text.split('\n');
  const maxW = container.type === 'arrow' || container.type === 'line' ? LABEL_MAX_WIDTH : containerTextWidth(container);
  return wrapText(el.text, fontString(el), maxW).split('\n');
}
