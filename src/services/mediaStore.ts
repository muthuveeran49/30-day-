import { LocalMediaEntry } from '../types';

const DB_NAME = 'sunrise_club_media_v1';
const DB_VERSION = 1;
const STORE_NAME = 'journal_media';

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'dayNumber' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function hydrateEntry(raw: LocalMediaEntry | undefined): LocalMediaEntry | undefined {
  if (!raw) return undefined;
  // Reconstruct a fresh in-memory Blob from ArrayBuffer when available
  // (avoids stale OS File handle issues in Chromium/Android WebViews)
  if (raw.buffer && raw.buffer.byteLength > 0) {
    const mime = raw.mimeType || (raw.mediaType === 'video' ? 'video/mp4' : 'image/jpeg');
    return {
      ...raw,
      blob: new Blob([raw.buffer], { type: mime }),
    };
  }
  return raw;
}

export async function saveDayMedia(entry: LocalMediaEntry): Promise<void> {
  let buffer = entry.buffer;
  let materializedBlob = entry.blob;
  const mime = entry.mimeType || (entry.mediaType === 'video' ? 'video/mp4' : 'image/jpeg');

  if (!buffer && entry.blob) {
    buffer = await entry.blob.arrayBuffer();
    materializedBlob = new Blob([buffer], { type: mime });
  }

  const recordToStore: LocalMediaEntry = {
    ...entry,
    mimeType: mime,
    blob: materializedBlob,
    buffer,
  };

  const db = await openMediaDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(recordToStore);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function getDayMedia(dayNumber: number): Promise<LocalMediaEntry | undefined> {
  const db = await openMediaDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(dayNumber);
    req.onsuccess = () => {
      db.close();
      resolve(hydrateEntry(req.result as LocalMediaEntry | undefined));
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}

export async function getAllLocalMedia(): Promise<Record<number, LocalMediaEntry>> {
  const db = await openMediaDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => {
      db.close();
      const map: Record<number, LocalMediaEntry> = {};
      for (const item of req.result as LocalMediaEntry[]) {
        const hydrated = hydrateEntry(item);
        if (hydrated) {
          map[hydrated.dayNumber] = hydrated;
        }
      }
      resolve(map);
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}

export async function deleteDayMedia(dayNumber: number): Promise<void> {
  const db = await openMediaDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(dayNumber);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}
