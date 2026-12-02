// Generates the PWA PNG icons in public/icons without any image library.
// Run with: node scripts/make-icons.mjs
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

const BRAND = [0x69, 0x65, 0xdb];
const WHITE = [255, 255, 255];

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function encodePNG(size, rgba) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// Shapes are described in a 0..1 unit square.
function insideRoundRect(x, y, x0, y0, x1, y1, r) {
  const cx = Math.min(Math.max(x, x0 + r), x1 - r);
  const cy = Math.min(Math.max(y, y0 + r), y1 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

function rotate(x, y, cx, cy, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c];
}

// Pencil drawn along the local x axis, then rotated 45deg.
function insidePencil(x, y) {
  const [lx, ly] = rotate(x, y, 0.5, 0.5, Math.PI / 4);
  const half = 0.075;
  if (lx >= 0.3 && lx <= 0.76 && Math.abs(ly - 0.5) <= half) {
    // body with a small gap that suggests the ferrule
    return !(lx > 0.66 && lx < 0.68);
  }
  if (lx >= 0.2 && lx < 0.3) {
    // tip: triangle
    const t = (lx - 0.2) / 0.1;
    return Math.abs(ly - 0.5) <= half * t;
  }
  return false;
}

function render(size, { maskable }) {
  const buf = Buffer.alloc(size * size * 4);
  const ss = 4;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let bg = 0, fg = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const x = (px + (sx + 0.5) / ss) / size;
          const y = (py + (sy + 0.5) / ss) / size;
          let inBg;
          if (maskable) inBg = true;
          else {
            const [rx, ry] = rotate(x, y, 0.5, 0.5, 0.06);
            inBg = insideRoundRect(rx, ry, 0.08, 0.08, 0.92, 0.92, 0.18);
          }
          if (inBg) {
            bg++;
            // maskable icons keep the glyph inside the 80% safe zone
            const gx = maskable ? 0.5 + (x - 0.5) / 0.8 : x;
            const gy = maskable ? 0.5 + (y - 0.5) / 0.8 : y;
            if (insidePencil(gx, gy)) fg++;
          }
        }
      }
      const n = ss * ss;
      const i = (py * size + px) * 4;
      const a = bg / n;
      const f = bg ? fg / bg : 0;
      buf[i] = Math.round(BRAND[0] * (1 - f) + WHITE[0] * f);
      buf[i + 1] = Math.round(BRAND[1] * (1 - f) + WHITE[1] * f);
      buf[i + 2] = Math.round(BRAND[2] * (1 - f) + WHITE[2] * f);
      buf[i + 3] = Math.round(a * 255);
    }
  }
  return encodePNG(size, buf);
}

mkdirSync('public/icons', { recursive: true });
writeFileSync('public/icons/icon-192.png', render(192, { maskable: false }));
writeFileSync('public/icons/icon-512.png', render(512, { maskable: false }));
writeFileSync('public/icons/maskable-512.png', render(512, { maskable: true }));
writeFileSync('public/icons/apple-touch-icon.png', render(180, { maskable: true }));
console.log('icons written');
