// Freehand pencil stroke (F-24): turns a list of pointer samples into a
// filled outline whose width follows pen pressure, or pointer speed when the
// device has no pressure.

function baseRadius(strokeWidth) {
  return 0.75 * strokeWidth + 0.75;
}

function computeRadii(points, pressures, strokeWidth) {
  const base = baseRadius(strokeWidth);
  const n = points.length;
  const radii = new Array(n);
  if (pressures && pressures.length === n) {
    for (let i = 0; i < n; i++) radii[i] = base * (0.35 + 0.95 * pressures[i]);
  } else {
    let v = 0;
    for (let i = 0; i < n; i++) {
      const d = i === 0 ? 0 : Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
      v = v * 0.7 + d * 0.3;
      radii[i] = base * Math.min(1.25, Math.max(0.55, 1.3 - v / 30));
    }
  }
  // taper the ends a little
  const taper = Math.min(4, Math.floor(n / 3));
  for (let i = 0; i < taper; i++) {
    const t = 0.55 + (0.45 * (i + 1)) / (taper + 1);
    radii[i] *= t;
    radii[n - 1 - i] *= t;
  }
  return radii;
}

function smooth(points) {
  if (points.length < 3) return points;
  const out = [points[0]];
  let prev = points[0];
  for (let i = 1; i < points.length; i++) {
    const p = points[i];
    const s = [prev[0] + (p[0] - prev[0]) * 0.6, prev[1] + (p[1] - prev[1]) * 0.6];
    out.push(s);
    prev = s;
  }
  out[out.length - 1] = points[points.length - 1];
  return out;
}

function circleOps(cx, cy, r) {
  const k = 0.5523 * r;
  return [
    ['M', cx + r, cy],
    ['C', cx + r, cy + k, cx + k, cy + r, cx, cy + r],
    ['C', cx - k, cy + r, cx - r, cy + k, cx - r, cy],
    ['C', cx - r, cy - k, cx - k, cy - r, cx, cy - r],
    ['C', cx + k, cy - r, cx + r, cy - k, cx + r, cy],
    ['Z'],
  ];
}

export function freedrawOps(rawPoints, pressures, strokeWidth) {
  // drop consecutive duplicates
  const pts = [];
  const prs = [];
  for (let i = 0; i < rawPoints.length; i++) {
    const p = rawPoints[i];
    const last = pts[pts.length - 1];
    if (last && Math.abs(last[0] - p[0]) < 0.3 && Math.abs(last[1] - p[1]) < 0.3) continue;
    pts.push(p);
    if (pressures) prs.push(pressures[i] ?? 0.5);
  }
  if (pts.length === 0) return [];
  if (pts.length === 1) return circleOps(pts[0][0], pts[0][1], baseRadius(strokeWidth));

  const points = smooth(pts);
  const radii = computeRadii(points, pressures ? prs : null, strokeWidth);
  const n = points.length;
  const left = [], right = [];
  for (let i = 0; i < n; i++) {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    const r = radii[i];
    left.push([points[i][0] - dy * r, points[i][1] + dx * r]);
    right.push([points[i][0] + dy * r, points[i][1] - dx * r]);
  }

  const cap = (center, from, r, dirSign) => {
    const out = [];
    const a0 = Math.atan2(from[1] - center[1], from[0] - center[0]);
    for (let k = 1; k < 6; k++) {
      const a = a0 + dirSign * (Math.PI * k) / 6;
      out.push([center[0] + Math.cos(a) * r, center[1] + Math.sin(a) * r]);
    }
    return out;
  };

  const outline = [
    ...left,
    ...cap(points[n - 1], left[n - 1], radii[n - 1], -1),
    ...right.reverse(),
    ...cap(points[0], right[right.length - 1], radii[0], -1),
  ];

  // smooth closed path through midpoints
  const ops = [];
  const m = outline.length;
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const start = mid(outline[m - 1], outline[0]);
  ops.push(['M', start[0], start[1]]);
  for (let i = 0; i < m; i++) {
    const p = outline[i];
    const q = mid(p, outline[(i + 1) % m]);
    ops.push(['Q', p[0], p[1], q[0], q[1]]);
  }
  ops.push(['Z']);
  return ops;
}
