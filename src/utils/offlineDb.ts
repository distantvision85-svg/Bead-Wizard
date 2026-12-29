/**
 * Zero-dependency IndexedDB persistence layer for Bead-Wizard offline storage.
 * Stores:
 *  - kv: active AppState draft, cached bead catalog, Make Mode progress, saved motifs
 *  - projects: multi-project library with full grid & metadata
 *  - stash: user's owned bead inventory (SKU id -> grams/tubes)
 */
import type { SavedMotif } from '../types';

const DB_NAME = 'bead-wizard-offline-db';
const DB_VERSION = 1;

export interface SavedProjectRecord {
  id: string;
  name: string;
  updatedAt: number;
  style: string;
  material: string;
  cols: number;
  rows: number;
  targetForm?: string;
  state: unknown;
}

export interface StashEntry {
  skuId: string;
  grams: number;
  notes?: string;
  updatedAt: number;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      dbPromise = null;
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('kv')) {
        db.createObjectStore('kv');
      }
      if (!db.objectStoreNames.contains('projects')) {
        const store = db.createObjectStore('projects', { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains('stash')) {
        db.createObjectStore('stash', { keyPath: 'skuId' });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      db.onclose = () => {
        dbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => {
      dbPromise = null;
      reject(req.error || new Error('Failed to open IndexedDB'));
    };
    req.onblocked = () => {
      dbPromise = null;
      reject(new Error('IndexedDB open blocked'));
    };
  });

  return dbPromise;
}

export async function idbGet<T = unknown>(key: string): Promise<T | null> {
  try {
    const db = await openDb();
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction('kv', 'readonly');
      const req = tx.objectStore('kv').get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => reject(req.error);
      tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
    });
  } catch {
    return null;
  }
}

export async function idbSet(key: string, value: unknown): Promise<boolean> {
  try {
    const db = await openDb();
    return await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
    });
  } catch {
    return false;
  }
}

export async function idbDelete(key: string): Promise<boolean> {
  try {
    const db = await openDb();
    return await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction('kv', 'readwrite');
      tx.objectStore('kv').delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
    });
  } catch {
    return false;
  }
}

export async function idbKeys(): Promise<string[]> {
  try {
    const db = await openDb();
    return await new Promise<string[]>((resolve, reject) => {
      const tx = db.transaction('kv', 'readonly');
      const req = tx.objectStore('kv').getAllKeys();
      req.onsuccess = () => resolve(((req.result as IDBValidKey[]) || []).map(String));
      req.onerror = () => reject(req.error);
      tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
    });
  } catch {
    return [];
  }
}

export async function saveProjectToDb(record: SavedProjectRecord): Promise<boolean> {
  try {
    const db = await openDb();
    return await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction('projects', 'readwrite');
      tx.objectStore('projects').put(record);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
    });
  } catch {
    return false;
  }
}

export async function listProjectsFromDb(): Promise<SavedProjectRecord[]> {
  try {
    const db = await openDb();
    return await new Promise<SavedProjectRecord[]>((resolve, reject) => {
      const tx = db.transaction('projects', 'readonly');
      const req = tx.objectStore('projects').getAll();
      req.onsuccess = () => {
        const list = (req.result as SavedProjectRecord[]) || [];
        list.sort((a, b) => b.updatedAt - a.updatedAt);
        resolve(list);
      };
      req.onerror = () => reject(req.error);
      tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
    });
  } catch {
    return [];
  }
}

export async function deleteProjectFromDb(id: string): Promise<boolean> {
  try {
    const db = await openDb();
    return await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction('projects', 'readwrite');
      tx.objectStore('projects').delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
    });
  } catch {
    return false;
  }
}

export async function getAllStash(): Promise<Record<string, StashEntry>> {
  try {
    const db = await openDb();
    return await new Promise<Record<string, StashEntry>>((resolve, reject) => {
      const tx = db.transaction('stash', 'readonly');
      const req = tx.objectStore('stash').getAll();
      req.onsuccess = () => {
        const map: Record<string, StashEntry> = {};
        for (const item of (req.result as StashEntry[]) || []) {
          map[item.skuId] = item;
        }
        resolve(map);
      };
      req.onerror = () => reject(req.error);
      tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
    });
  } catch {
    return {};
  }
}

export async function setStashEntry(entry: StashEntry | null, skuId: string): Promise<boolean> {
  try {
    const db = await openDb();
    return await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction('stash', 'readwrite');
      const store = tx.objectStore('stash');
      if (!entry || entry.grams <= 0) {
        store.delete(skuId);
      } else {
        store.put(entry);
      }
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
    });
  } catch {
    return false;
  }
}

export async function getSavedMotifs(): Promise<SavedMotif[]> {
  const motifs = await idbGet<SavedMotif[]>('saved-motifs');
  return Array.isArray(motifs) ? motifs : [];
}

export async function saveMotifs(motifs: SavedMotif[]): Promise<boolean> {
  return idbSet('saved-motifs', motifs);
}

export async function clearOfflineDb(): Promise<boolean> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(['kv', 'projects', 'stash'], 'readwrite');
      tx.objectStore('kv').clear();
      tx.objectStore('projects').clear();
      tx.objectStore('stash').clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
    });
    return true;
  } catch {
    return false;
  }
}
