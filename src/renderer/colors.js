// Dark-mode colour handling (F-162). Instead of inverting the whole canvas,
// each colour gets its lightness flipped while keeping its hue, so black
// strokes become near-white and a light red fill becomes a dark red.
// The stored element data never changes.

const cache = new Map();

function parseColor(color) {
  if (!color || color === 'transparent') return null;
  let c = color.trim().toLowerCase();
  if (c[0] === '#') {
    c = c.slice(1);
    if (c.length === 3 || c.length === 4) c = c.split('').map((x) => x + x).join('');
    if (c.length !== 6 && c.length !== 8) return null;
    const n = parseInt(c.slice(0, 6), 16);
    const a = c.length === 8 ? parseInt(c.slice(6, 8), 16) / 255 : 1;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, a];
  }
  const m = c.match(/^rgba?\(([^)]+)\)$/);
  if (m) {
    const parts = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    return [parts[0], parts[1], parts[2], parts.length > 3 ? parts[3] : 1];
  }
  return null;
}

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6;
  }
  return [h * 360, s * 100, l * 100];
}

export function invertColor(color) {
  if (cache.has(color)) return cache.get(color);
  const rgb = parseColor(color);
  let out = color;
  if (rgb) {
    const [h, s, l] = rgbToHsl(rgb[0], rgb[1], rgb[2]);
    // flip lightness, keep it a little away from pure white / black
    const nl = Math.min(93, Math.max(8, 100 - l * 0.93));
    out = `hsla(${h.toFixed(1)}, ${s.toFixed(1)}%, ${nl.toFixed(1)}%, ${rgb[3]})`;
  }
  if (cache.size > 500) cache.clear();
  cache.set(color, out);
  return out;
}

/** Colour as it should be painted for the given theme. */
export function themed(color, dark) {
  if (!dark || !color || color === 'transparent') return color;
  return invertColor(color);
}
