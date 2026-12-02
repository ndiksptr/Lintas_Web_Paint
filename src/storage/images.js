// Inserted images (F-90..F-92). Image data lives in the IndexedDB "files"
// store as a Blob; elements only reference it by fileId. Decoded images are
// kept in memory for drawing.

import { getFile, putFile } from './db.js';
import { randomId } from '../renderer/rng.js';
import { requestRender } from '../renderer/scheduler.js';

export const SUPPORTED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/svg+xml'];
const MAX_SIDE = 2000;

// fileId -> { status: 'loading' | 'ready' | 'error', image, mimeType, blob }
const cache = new Map();

export function getImageEntry(fileId) {
  return cache.get(fileId) || null;
}

function decode(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('decode failed'));
    };
    img.src = url;
  });
}

/** Make sure the image for a fileId is (being) loaded. */
export function ensureImage(fileId) {
  if (!fileId || cache.has(fileId)) return;
  const entry = { status: 'loading', image: null, mimeType: null, blob: null };
  cache.set(fileId, entry);
  getFile(fileId)
    .then(async (rec) => {
      if (!rec) throw new Error('missing');
      entry.blob = rec.blob;
      entry.mimeType = rec.mimeType;
      entry.image = await decode(rec.blob);
      entry.status = 'ready';
    })
    .catch(() => {
      entry.status = 'error';
    })
    .finally(requestRender);
}

export function loadImagesFor(elements) {
  for (const el of elements) if (el.type === 'image' && el.fileId) ensureImage(el.fileId);
}

/** Downscale large raster images so they fit in MAX_SIDE (F-91). */
async function maybeResize(blob, mimeType) {
  if (mimeType === 'image/svg+xml') return blob;
  const img = await decode(blob);
  const w = img.naturalWidth, h = img.naturalHeight;
  if (Math.max(w, h) <= MAX_SIDE) return blob;
  const scale = MAX_SIDE / Math.max(w, h);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  const outType = mimeType === 'image/jpeg' ? 'image/jpeg' : mimeType === 'image/webp' ? 'image/webp' : 'image/png';
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b || blob), outType, 0.9));
}

/** Store a picked/pasted/dropped image. Returns { fileId, width, height }. */
export async function addImageFile(file) {
  const mimeType = file.type || 'image/png';
  if (!SUPPORTED_IMAGE_TYPES.includes(mimeType)) throw new Error('unsupported');
  const blob = await maybeResize(file, mimeType);
  const fileId = randomId();
  await putFile({ id: fileId, mimeType: blob.type || mimeType, blob, createdAt: Date.now() });
  const image = await decode(blob);
  cache.set(fileId, { status: 'ready', image, mimeType: blob.type || mimeType, blob });
  return { fileId, width: image.naturalWidth || 300, height: image.naturalHeight || 200 };
}

/** Store an image coming from a .lintas file or the clipboard (data URL). */
export async function addImageFromDataURL(fileId, dataURL, mimeType) {
  const blob = await (await fetch(dataURL)).blob();
  const type = mimeType || blob.type;
  await putFile({ id: fileId, mimeType: type, blob, createdAt: Date.now() });
  cache.delete(fileId);
  ensureImage(fileId);
}

export function blobToDataURL(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

/** Data URLs for all images used by the elements (for saving/exporting). */
export async function collectFiles(elements) {
  const files = {};
  for (const el of elements) {
    if (el.type !== 'image' || !el.fileId || files[el.fileId]) continue;
    let blob = cache.get(el.fileId)?.blob;
    let mimeType = cache.get(el.fileId)?.mimeType;
    if (!blob) {
      const rec = await getFile(el.fileId).catch(() => null);
      if (!rec) continue;
      blob = rec.blob;
      mimeType = rec.mimeType;
    }
    files[el.fileId] = { mimeType, dataURL: await blobToDataURL(blob) };
  }
  return files;
}
