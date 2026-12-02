// Interactive overlay drawn above the scene: selection outlines, transform
// handles, line point handles, binding highlight, selection box, snap guides
// and the eraser trail.

import { getElementBox, getOutlinePolygon } from '../scene/geometry.js';
import { absolutePoints } from '../scene/elements.js';
import { getTransformFrame, getHandles, HANDLE_SIZE, usesPointHandles, transformTargets } from '../scene/transform.js';
import { transient } from '../scene/transient.js';

const ACCENT = '#6965db';

function rotatedRect(ctx, x1, y1, x2, y2, angle) {
  const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle || 0);
  ctx.strokeRect(x1 - cx, y1 - cy, x2 - x1, y2 - y1);
  ctx.restore();
}

export function linearHandlePoints(el) {
  const pts = absolutePoints(el);
  const mids = [];
  for (let i = 0; i < pts.length - 1; i++) {
    mids.push([(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2]);
  }
  return { pts, mids };
}

export function drawOverlay(ctx, state, byId) {
  const zoom = state.appState.zoom;
  const lw = 1 / zoom;
  const selected = state.elements.filter((e) => state.selectedIds[e.id] && !e.containerId);

  ctx.save();
  ctx.lineWidth = lw;
  ctx.strokeStyle = ACCENT;

  // binding highlight
  if (transient.bindTarget) {
    const t = byId.get(transient.bindTarget);
    if (t) {
      const poly = getOutlinePolygon(t);
      ctx.save();
      ctx.lineWidth = 4 / zoom;
      ctx.strokeStyle = 'rgba(105, 101, 219, 0.45)';
      ctx.beginPath();
      poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
  }

  // outline per selected element
  const pad = 4 / zoom;
  if (!state.editingTextId) {
    ctx.setLineDash(selected.length > 1 ? [4 / zoom, 3 / zoom] : []);
    for (const el of selected) {
      if (el.id === state.editingLinearId) continue;
      if (usesPointHandles([el])) continue;
      const [x1, y1, x2, y2] = getElementBox(el);
      rotatedRect(ctx, x1 - pad, y1 - pad, x2 + pad, y2 + pad, el.angle);
    }
    ctx.setLineDash([]);

    const targets = transformTargets(selected);
    if (state.editingLinearId) {
      const el = byId.get(state.editingLinearId);
      if (el) drawPointHandles(ctx, el, zoom, true);
    } else if (usesPointHandles(targets)) {
      drawPointHandles(ctx, targets[0], zoom, false);
    } else if (!state.multiPointActive) {
      const frame = getTransformFrame(selected);
      if (frame) {
        if (targets.length > 1) {
          rotatedRect(ctx, frame.x1 - pad, frame.y1 - pad, frame.x2 + pad, frame.y2 + pad, 0);
        }
        drawHandles(ctx, getHandles(frame, zoom), frame.angle, zoom);
      }
    }
  }

  // selection box
  if (transient.selectionBox) {
    const [x1, y1, x2, y2] = transient.selectionBox;
    ctx.fillStyle = 'rgba(105, 101, 219, 0.08)';
    ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
    ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
  }

  // snap guides
  if (transient.snapLines.length) {
    ctx.strokeStyle = '#e8590c';
    ctx.setLineDash([4 / zoom, 4 / zoom]);
    ctx.beginPath();
    for (const l of transient.snapLines) {
      ctx.moveTo(l.x1, l.y1);
      ctx.lineTo(l.x2, l.y2);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // eraser trail
  const trail = transient.eraserTrail;
  if (trail.length > 1) {
    ctx.strokeStyle = 'rgba(128, 128, 128, 0.35)';
    ctx.lineWidth = 6 / zoom;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    trail.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
  ctx.restore();
}

function drawHandles(ctx, handles, angle, zoom) {
  const s = HANDLE_SIZE / zoom;
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 1.2 / zoom;
  for (const h of handles) {
    if (h.type === 'rotation') {
      ctx.beginPath();
      ctx.arc(h.x, h.y, s / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      continue;
    }
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-s / 2, -s / 2, s, s, 2 / zoom) : ctx.rect(-s / 2, -s / 2, s, s);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawPointHandles(ctx, el, zoom, editing) {
  const { pts, mids } = linearHandlePoints(el);
  const r = 5 / zoom;
  ctx.save();
  ctx.lineWidth = 1.2 / zoom;
  if (editing) {
    // faint line connecting the points
    ctx.strokeStyle = 'rgba(105, 101, 219, 0.5)';
    ctx.setLineDash([3 / zoom, 3 / zoom]);
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(105, 101, 219, 0.35)';
    for (const [x, y] of mids) {
      ctx.beginPath();
      ctx.arc(x, y, r * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  pts.forEach(([x, y], i) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = transient.activePointIndex === i || transient.hoverPointIndex === i ? ACCENT : '#ffffff';
    ctx.strokeStyle = ACCENT;
    ctx.fill();
    ctx.stroke();
  });
  ctx.restore();
}
