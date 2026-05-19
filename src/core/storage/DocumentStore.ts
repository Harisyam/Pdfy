import { openDB, type IDBPDatabase } from 'idb';

export interface DocRecord {
  id: string;
  name: string;
  contentHash: string;
  lastOpenedAt: number;
  size: number;
}

export interface BlobRecord {
  docId: string;
  version: number;
  blob: Blob;
  createdAt: number;
  label?: string;
}

export interface HistoryRecord {
  docId: string;
  seq: number;
  patches: unknown;
  inverse: unknown;
  label: string;
  ts: number;
}

export interface PrefsRecord {
  key: string;
  value: unknown;
}

export interface AnnotSnapshot {
  contentHash: string;
  annotsJSON: string;
  savedAt: number;
}

interface Schema {
  documents: { key: string; value: DocRecord; indexes: { 'by-hash': string } };
  blobs: { key: [string, number]; value: BlobRecord; indexes: { 'by-doc': string } };
  history: { key: [string, number]; value: HistoryRecord; indexes: { 'by-doc': string } };
  prefs: { key: string; value: PrefsRecord };
  annotSnapshots: { key: string; value: AnnotSnapshot };
}

const DB_NAME = 'pdfy';
const DB_VERSION = 2;

let dbPromise: Promise<IDBPDatabase<Schema>> | null = null;
function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<Schema>(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion) {
        if (!db.objectStoreNames.contains('documents')) {
          const docs = db.createObjectStore('documents', { keyPath: 'id' });
          docs.createIndex('by-hash', 'contentHash');
        }
        if (!db.objectStoreNames.contains('blobs')) {
          const blobs = db.createObjectStore('blobs', { keyPath: ['docId', 'version'] });
          blobs.createIndex('by-doc', 'docId');
        }
        if (!db.objectStoreNames.contains('history')) {
          const hist = db.createObjectStore('history', { keyPath: ['docId', 'seq'] });
          hist.createIndex('by-doc', 'docId');
        }
        if (!db.objectStoreNames.contains('prefs')) {
          db.createObjectStore('prefs', { keyPath: 'key' });
        }
        if (oldVersion < 2 && !db.objectStoreNames.contains('annotSnapshots')) {
          db.createObjectStore('annotSnapshots', { keyPath: 'contentHash' });
        }
      },
    });
  }
  return dbPromise;
}

export const DocumentStore = {
  async putDoc(rec: DocRecord) {
    const db = await getDb();
    await db.put('documents', rec);
  },
  async getDoc(id: string) {
    const db = await getDb();
    return db.get('documents', id);
  },
  async listDocs() {
    const db = await getDb();
    return db.getAll('documents');
  },
  async deleteDoc(id: string) {
    const db = await getDb();
    const tx = db.transaction(['documents', 'blobs', 'history'], 'readwrite');
    await tx.objectStore('documents').delete(id);
    const blobs = await tx.objectStore('blobs').index('by-doc').getAllKeys(id);
    for (const k of blobs) await tx.objectStore('blobs').delete(k);
    const hist = await tx.objectStore('history').index('by-doc').getAllKeys(id);
    for (const k of hist) await tx.objectStore('history').delete(k);
    await tx.done;
  },
  async putBlob(rec: BlobRecord) {
    const db = await getDb();
    await db.put('blobs', rec);
  },
  async latestBlob(docId: string) {
    const db = await getDb();
    const all = await db.getAllFromIndex('blobs', 'by-doc', docId);
    if (!all.length) return undefined;
    return all.reduce((a, b) => (a.version >= b.version ? a : b));
  },
  async getPref<T = unknown>(key: string): Promise<T | undefined> {
    const db = await getDb();
    const r = await db.get('prefs', key);
    return r?.value as T | undefined;
  },
  async setPref(key: string, value: unknown) {
    const db = await getDb();
    await db.put('prefs', { key, value });
  },
  async saveAnnotSnapshot(rec: AnnotSnapshot) {
    const db = await getDb();
    await db.put('annotSnapshots', rec);
  },
  async getAnnotSnapshot(contentHash: string): Promise<AnnotSnapshot | undefined> {
    const db = await getDb();
    return db.get('annotSnapshots', contentHash);
  },
  async deleteAnnotSnapshot(contentHash: string) {
    const db = await getDb();
    await db.delete('annotSnapshots', contentHash);
  },
};

export async function sha256Hex(buf: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
