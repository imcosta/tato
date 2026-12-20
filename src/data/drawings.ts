// The child's drawings (the Draw door, D-56). They are pictures, too big for
// localStorage, so they live in IndexedDB, on this device only: nothing is sent
// anywhere unless an adult shares one from the panel.
//
// A drawing is a PNG of the whole sheet plus a small thumbnail for the gallery.
// The child never deletes one: only the adult's screen calls deleteDrawing.

import { MAX_DRAWINGS } from '../content/draw';

export interface DrawingInfo {
  id: string;
  /** Milliseconds since the epoch. */
  created: number;
  updated: number;
}

export interface StoredDrawing extends DrawingInfo {
  /** The whole sheet, PNG. */
  picture: Blob;
  /** A small copy for the gallery, PNG. */
  thumb: Blob;
}

const DB = 'tato';
const STORE = 'drawings';

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  // Ask the browser not to evict the drawings when space runs short. Best effort.
  void navigator.storage?.persist?.().catch(() => false);
  return opening;
}

function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const request = work(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(request.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      }),
  );
}

/** Every drawing, oldest first (the order they hang on the wall). */
export async function listDrawings(): Promise<StoredDrawing[]> {
  const all = await run<StoredDrawing[]>('readonly', (s) => s.getAll());
  return all.sort((a, b) => a.created - b.created);
}

export async function countDrawings(): Promise<number> {
  return run<number>('readonly', (s) => s.count());
}

export async function loadDrawing(id: string): Promise<StoredDrawing | undefined> {
  return run<StoredDrawing | undefined>('readonly', (s) => s.get(id));
}

/** True while there is room for one more (the easel offers a new sheet only then). */
export async function roomForDrawing(): Promise<boolean> {
  return (await countDrawings()) < MAX_DRAWINGS;
}

/**
 * Saves a drawing. Without an id it is a new one (refused, returning null, when
 * the wall is full); with an id it replaces that drawing's pictures.
 */
export async function saveDrawing(picture: Blob, thumb: Blob, id?: string): Promise<DrawingInfo | null> {
  const now = Date.now();
  const before = id ? await loadDrawing(id) : undefined;
  if (!before && !(await roomForDrawing())) return null;
  const record: StoredDrawing = {
    id: before?.id ?? id ?? `d${now.toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`,
    created: before?.created ?? now,
    updated: now,
    picture,
    thumb,
  };
  await run('readwrite', (s) => s.put(record));
  return { id: record.id, created: record.created, updated: record.updated };
}

/** Only the adult's screen calls this. */
export async function deleteDrawing(id: string): Promise<void> {
  await run('readwrite', (s) => s.delete(id));
}
