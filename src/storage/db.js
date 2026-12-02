// IndexedDB access (F-110). Two stores:
//   drawings: { id, name, elements, appState, thumbnail, createdAt, updatedAt }
//   files:    { id, mimeType, blob, createdAt }

import { openDB } from 'idb';

let dbPromise = null;
let available = true;

export function getDB() {
  if (!dbPromise) {
    dbPromise = openDB('lintas', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('drawings')) {
          const s = db.createObjectStore('drawings', { keyPath: 'id' });
          s.createIndex('updatedAt', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('files')) {
          db.createObjectStore('files', { keyPath: 'id' });
        }
      },
    }).catch((err) => {
      available = false;
      throw err;
    });
  }
  return dbPromise;
}

export function isDBAvailable() {
  return available;
}

/** Check that IndexedDB actually works (it fails in some private modes). */
export async function probeStorage() {
  try {
    const db = await getDB();
    const tx = db.transaction('files', 'readwrite');
    await tx.store.put({ id: '__probe__', mimeType: 'text/plain', blob: new Blob(['ok']), createdAt: 0 });
    await tx.store.delete('__probe__');
    await tx.done;
    return true;
  } catch {
    available = false;
    return false;
  }
}

export async function putDrawing(record) {
  const db = await getDB();
  await db.put('drawings', record);
}

export async function getDrawing(id) {
  const db = await getDB();
  return db.get('drawings', id);
}

export async function deleteDrawingRecord(id) {
  const db = await getDB();
  await db.delete('drawings', id);
}

/** All drawings without their elements, newest first. */
export async function listDrawings() {
  const db = await getDB();
  const out = [];
  let cursor = await db.transaction('drawings').store.index('updatedAt').openCursor(null, 'prev');
  while (cursor) {
    const { id, name, thumbnail, createdAt, updatedAt } = cursor.value;
    out.push({ id, name, thumbnail, createdAt, updatedAt });
    cursor = await cursor.continue();
  }
  return out;
}

export async function allDrawingFileIds(exceptId) {
  const db = await getDB();
  const ids = new Set();
  let cursor = await db.transaction('drawings').store.openCursor();
  while (cursor) {
    if (cursor.value.id !== exceptId) {
      for (const el of cursor.value.elements || []) if (el.fileId) ids.add(el.fileId);
    }
    cursor = await cursor.continue();
  }
  return ids;
}

export async function putFile(record) {
  const db = await getDB();
  await db.put('files', record);
}

export async function getFile(id) {
  const db = await getDB();
  return db.get('files', id);
}

export async function deleteFile(id) {
  const db = await getDB();
  await db.delete('files', id);
}
