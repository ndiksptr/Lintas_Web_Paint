// PNG / SVG export (F-132..F-135) and thumbnails.

import { renderScene } from '../renderer/renderScene.js';
import { getDrawable } from '../renderer/shapes.js';
import { opsToSvgPath } from '../renderer/path.js';
import { themed } from '../renderer/colors.js';
import { dashFor } from '../renderer/shapes.js';
import { getCommonBounds, getElementBox } from '../scene/geometry.js';
import { FONT_FAMILIES, getTextLines, LINE_HEIGHT } from '../scene/text.js';
import { collectFiles } from './images.js';

export const EXPORT_PADDING = 16;

export function exportBounds(elements) {
  return getCommonBounds(elements, true);
}

/** Render elements onto a new canvas. */
export function renderToCanvas(elements, { scale = 1, padding = EXPORT_PADDING, transparent = false, dark = false, background = '#ffffff', maxSize = 0 } = {}) {
  const canvas = document.createElement('canvas');
  const b = exportBounds(elements);
  if (!b) {
    canvas.width = canvas.height = 1;
    return canvas;
  }
  const w = b[2] - b[0] + padding * 2;
  const h = b[3] - b[1] + padding * 2;
  let s = scale;
  if (maxSize) s = Math.min(maxSize / w, maxSize / h, scale);
  // browsers cap canvas size; stay well below the limit
  s = Math.min(s, 16384 / w, 16384 / h);
  canvas.width = Math.max(1, Math.ceil(w * s));
  canvas.height = Math.max(1, Math.ceil(h * s));
  const ctx = canvas.getContext('2d');
  renderScene(ctx, {
    elements,
    appState: {
      viewBackgroundColor: background,
      zoom: s,
      scrollX: -b[0] + padding,
      scrollY: -b[1] + padding,
      gridMode: false,
    },
    width: canvas.width,
    height: canvas.height,
    dpr: 1,
    dark,
    transparent,
  });
  return canvas;
}

export function canvasToBlob(canvas, type = 'image/png', quality) {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), type, quality),
  );
}

export function makeThumbnail(elements, background, dark = false) {
  if (!elements.length) return null;
  const canvas = renderToCanvas(elements, { padding: 24, maxSize: 280, background, dark, scale: 1 });
  try {
    return canvas.toDataURL('image/webp', 0.7);
  } catch {
    return null;
  }
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function safeFileName(name) {
  return (name || 'drawing').replace(/[\\/:*?"<>|]+/g, '_').trim().slice(0, 120) || 'drawing';
}

export async function exportPNGBlob(elements, opts) {
  return canvasToBlob(renderToCanvas(elements, opts));
}

export async function copyPNGToClipboard(elements, opts) {
  if (!navigator.clipboard || typeof ClipboardItem === 'undefined') throw new Error('unsupported');
  // pass a promise so Safari keeps the user gesture
  const item = new ClipboardItem({ 'image/png': exportPNGBlob(elements, opts) });
  await navigator.clipboard.write([item]);
}

/* ---------------- SVG ---------------- */

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

let fontDataPromise = null;
function handFontDataURL() {
  if (!fontDataPromise) {
    fontDataPromise = fetch('/fonts/Kalam-Regular.woff2')
      .then((r) => r.blob())
      .then(
        (blob) =>
          new Promise((resolve) => {
            const fr = new FileReader();
            fr.onload = () => resolve(fr.result);
            fr.onerror = () => resolve(null);
            fr.readAsDataURL(blob);
          }),
      )
      .catch(() => null);
  }
  return fontDataPromise;
}

export async function exportSVG(elements, { transparent = false, dark = false, background = '#ffffff', padding = EXPORT_PADDING } = {}) {
  const b = exportBounds(elements);
  if (!b) return '<svg xmlns="http://www.w3.org/2000/svg"/>';
  const W = Math.ceil(b[2] - b[0] + padding * 2);
  const H = Math.ceil(b[3] - b[1] + padding * 2);
  const ox = -b[0] + padding, oy = -b[1] + padding;
  const byId = new Map(elements.map((e) => [e.id, e]));
  const files = await collectFiles(elements);
  const out = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`);
  out.push('<!-- svg-source:lintas -->');
  if (elements.some((e) => e.type === 'text' && e.fontFamily === 'hand')) {
    const font = await handFontDataURL();
    if (font) out.push(`<defs><style>@font-face{font-family:"Lintas Hand";src:url(${font}) format("woff2");}</style></defs>`);
  }
  if (!transparent) out.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="${esc(themed(background, dark))}"/>`);

  for (const el of elements) {
    if (el.isDeleted) continue;
    const [x1, y1, x2, y2] = getElementBox(el);
    const cx = (x1 + x2) / 2 + ox, cy = (y1 + y2) / 2 + oy;
    const rot = el.angle ? ` transform="rotate(${((el.angle * 180) / Math.PI).toFixed(3)} ${cx.toFixed(2)} ${cy.toFixed(2)})"` : '';
    const op = (el.opacity ?? 100) / 100;
    out.push(`<g${rot}${op < 1 ? ` opacity="${op}"` : ''}>`);
    if (el.type === 'text') {
      const container = el.containerId ? byId.get(el.containerId) : null;
      const lines = getTextLines(el, container);
      const lh = el.fontSize * LINE_HEIGHT;
      const align = container ? 'center' : el.textAlign;
      const anchor = align === 'center' ? 'middle' : align === 'right' ? 'end' : 'start';
      const ax = (align === 'center' ? el.x + el.width / 2 : align === 'right' ? el.x + el.width : el.x) + ox;
      const family = esc(FONT_FAMILIES[el.fontFamily] || FONT_FAMILIES.hand);
      if (container && (container.type === 'arrow' || container.type === 'line')) {
        out.push(`<rect x="${(el.x + ox - 4).toFixed(2)}" y="${(el.y + oy).toFixed(2)}" width="${(el.width + 8).toFixed(2)}" height="${el.height.toFixed(2)}" fill="${esc(themed(background, dark))}"/>`);
      }
      lines.forEach((line, i) => {
        out.push(
          `<text x="${ax.toFixed(2)}" y="${(el.y + oy + lh * (i + 0.5)).toFixed(2)}" font-family="${family}" font-size="${el.fontSize}" fill="${esc(themed(el.strokeColor, dark))}" text-anchor="${anchor}" dominant-baseline="middle" style="white-space:pre">${esc(line)}</text>`,
        );
      });
    } else if (el.type === 'image') {
      const f = files[el.fileId];
      if (f) {
        out.push(`<image href="${f.dataURL}" x="${(el.x + ox).toFixed(2)}" y="${(el.y + oy).toFixed(2)}" width="${el.width.toFixed(2)}" height="${el.height.toFixed(2)}" preserveAspectRatio="none"/>`);
      }
    } else {
      const drawable = getDrawable(el);
      for (const set of drawable.sets) {
        const color = esc(themed(set.color === 'stroke' ? el.strokeColor : el.backgroundColor, dark));
        const d = opsToSvgPath(set.ops, el.x + ox, el.y + oy);
        if (set.kind === 'fill') {
          out.push(`<path d="${d}" fill="${color}" stroke="none"/>`);
        } else {
          const dash = set.dash ? dashFor(el) : [];
          out.push(
            `<path d="${d}" fill="none" stroke="${color}" stroke-width="${set.width}" stroke-linecap="round" stroke-linejoin="round"${dash.length ? ` stroke-dasharray="${dash.join(' ')}"` : ''}/>`,
          );
        }
      }
    }
    out.push('</g>');
  }
  out.push('</svg>');
  return out.join('\n');
}
