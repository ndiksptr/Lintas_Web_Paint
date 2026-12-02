// Draws the scene on a 2D canvas. Used for the live canvas, exports and thumbnails.

import { getDrawable, pathFor, dashFor, pruneDrawableCache } from './shapes.js';
import { themed } from './colors.js';
import { getElementBounds, getElementBox, boundsIntersect } from '../scene/geometry.js';
import { fontString, getTextLines, LINE_HEIGHT } from '../scene/text.js';
import { getImageEntry } from '../storage/images.js';

export function paintElement(ctx, el, { dark, byId, faded = false, background }) {
  ctx.save();
  ctx.globalAlpha *= (el.opacity ?? 100) / 100 * (faded ? 0.25 : 1);
  if (el.angle) {
    const [x1, y1, x2, y2] = getElementBox(el);
    const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
    ctx.translate(cx, cy);
    ctx.rotate(el.angle);
    ctx.translate(-cx, -cy);
  }
  if (el.type === 'text') paintText(ctx, el, dark, byId, background);
  else if (el.type === 'image') paintImage(ctx, el, dark);
  else {
    ctx.translate(el.x, el.y);
    const drawable = getDrawable(el);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const set of drawable.sets) {
      const color = themed(set.color === 'stroke' ? el.strokeColor : el.backgroundColor, dark);
      const path = pathFor(set);
      if (set.kind === 'fill') {
        ctx.fillStyle = color;
        ctx.fill(path);
      } else {
        ctx.strokeStyle = color;
        ctx.lineWidth = set.width;
        ctx.setLineDash(set.dash ? dashFor(el) : []);
        ctx.stroke(path);
      }
    }
  }
  ctx.restore();
}

function paintText(ctx, el, dark, byId, background) {
  const container = el.containerId && byId ? byId.get(el.containerId) : null;
  const lines = getTextLines(el, container);
  const lh = el.fontSize * LINE_HEIGHT;
  if (container && (container.type === 'arrow' || container.type === 'line') && background) {
    // labels hide the part of the line behind them
    ctx.fillStyle = themed(background, dark);
    ctx.fillRect(el.x - 4, el.y, el.width + 8, el.height);
  }
  ctx.font = fontString(el);
  ctx.fillStyle = themed(el.strokeColor, dark);
  ctx.textBaseline = 'middle';
  const align = container ? 'center' : el.textAlign;
  ctx.textAlign = align;
  const ax = align === 'center' ? el.x + el.width / 2 : align === 'right' ? el.x + el.width : el.x;
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], ax, el.y + lh * (i + 0.5));
  }
}

function paintImage(ctx, el, dark) {
  const entry = getImageEntry(el.fileId);
  if (entry && entry.status === 'ready') {
    ctx.drawImage(entry.image, el.x, el.y, el.width, el.height);
    return;
  }
  // placeholder while loading or when the file is missing
  ctx.fillStyle = dark ? '#2a2a2e' : '#f1f3f5';
  ctx.fillRect(el.x, el.y, el.width, el.height);
  ctx.strokeStyle = dark ? '#555' : '#ced4da';
  ctx.setLineDash([6, 6]);
  ctx.lineWidth = 1;
  ctx.strokeRect(el.x, el.y, el.width, el.height);
}

function paintGrid(ctx, appState, width, height, dark) {
  const { zoom, scrollX, scrollY } = appState;
  let step = 20;
  while (step * zoom < 12) step *= 5;
  const size = Math.max(1, Math.min(2, zoom));
  ctx.fillStyle = dark ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.18)';
  const startX = Math.floor(-scrollX / step) * step;
  const startY = Math.floor(-scrollY / step) * step;
  const endX = -scrollX + width / zoom;
  const endY = -scrollY + height / zoom;
  for (let x = startX; x <= endX; x += step) {
    const sx = (x + scrollX) * zoom;
    for (let y = startY; y <= endY; y += step) {
      ctx.fillRect(sx - size / 2, (y + scrollY) * zoom - size / 2, size, size);
    }
  }
}

/**
 * Render the scene.
 * opts: { elements, appState, width, height, dpr, dark, skipIds, fadedIds, overlay(ctx) }
 */
export function renderScene(ctx, opts) {
  const { elements, appState, width, height, dpr = 1, dark = false, skipIds, fadedIds, overlay, transparent } = opts;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  if (!transparent) {
    ctx.fillStyle = themed(appState.viewBackgroundColor || '#ffffff', dark);
    ctx.fillRect(0, 0, width, height);
  }
  if (appState.gridMode && !opts.noGrid) paintGrid(ctx, appState, width, height, dark);

  const { zoom, scrollX, scrollY } = appState;
  ctx.scale(zoom, zoom);
  ctx.translate(scrollX, scrollY);
  const view = [-scrollX, -scrollY, -scrollX + width / zoom, -scrollY + height / zoom];
  const byId = new Map(elements.map((e) => [e.id, e]));

  for (const el of elements) {
    if (el.isDeleted || (skipIds && skipIds.has(el.id))) continue;
    if (!boundsIntersect(getElementBounds(el), view)) continue; // viewport culling
    paintElement(ctx, el, {
      dark,
      byId,
      faded: fadedIds && fadedIds.has(el.id),
      background: appState.viewBackgroundColor || '#ffffff',
    });
  }
  pruneDrawableCache(elements);
  if (overlay) overlay(ctx, byId);
}
