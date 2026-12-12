import type { DesignDocument, ThumbnailTemplate, VideoProjectRecord } from './types';

const DB_NAME = 'ytb_thumbnail_studio_db';
const DB_VERSION = 1;
const STORE_TEMPLATES = 'templates';
const STORE_PROJECTS = 'projects';
const CLEANUP_STARTERS_FLAG = 'ytb_thumb_starters_removed_v1';
const LEGACY_STARTER_IDS = [
  'starter-tech-series',
  'starter-video-badge-overlay',
  'starter-member-crimson',
  'starter-high-ctr-impact',
];

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_TEMPLATES)) {
        db.createObjectStore(STORE_TEMPLATES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        db.createObjectStore(STORE_PROJECTS, { keyPath: 'videoId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error('Không thể mở IndexedDB'));
    };
  });
  return dbPromise;
}

async function runTx<T>(
  storeName: string,
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const req = action(store);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
  });
}

async function cleanupLegacyStarterTemplates(): Promise<void> {
  if (localStorage.getItem(CLEANUP_STARTERS_FLAG) === '1') return;

  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_TEMPLATES, 'readwrite');
    const store = tx.objectStore(STORE_TEMPLATES);
    for (const id of LEGACY_STARTER_IDS) {
      store.delete(id);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to clean starter templates'));
  });
  localStorage.setItem(CLEANUP_STARTERS_FLAG, '1');
}

export async function listTemplates(): Promise<ThumbnailTemplate[]> {
  await cleanupLegacyStarterTemplates();
  const list = await runTx<ThumbnailTemplate[]>(STORE_TEMPLATES, 'readonly', (s) => s.getAll());
  return list.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveTemplate(template: ThumbnailTemplate): Promise<void> {
  await runTx(STORE_TEMPLATES, 'readwrite', (s) => s.put(structuredClone(template)));
}

export async function deleteTemplate(id: string): Promise<void> {
  await runTx(STORE_TEMPLATES, 'readwrite', (s) => s.delete(id));
}

export async function getVideoProject(videoId: string): Promise<VideoProjectRecord | undefined> {
  return runTx<VideoProjectRecord | undefined>(STORE_PROJECTS, 'readonly', (s) => s.get(videoId));
}

export async function saveVideoProject(
  videoId: string,
  title: string,
  design: DesignDocument,
): Promise<void> {
  const record: VideoProjectRecord = {
    videoId,
    title,
    updatedAt: Date.now(),
    design: structuredClone(design),
  };
  await runTx(STORE_PROJECTS, 'readwrite', (s) => s.put(record));
}

export async function deleteVideoProject(videoId: string): Promise<void> {
  await runTx(STORE_PROJECTS, 'readwrite', (s) => s.delete(videoId));
}

export async function exportTemplatesJson(): Promise<string> {
  const templates = await listTemplates();
  return JSON.stringify(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      templates,
    },
    null,
    2,
  );
}

export async function importTemplatesJson(rawJson: string): Promise<number> {
  const parsed = JSON.parse(rawJson) as { templates?: ThumbnailTemplate[] } | ThumbnailTemplate[];
  const list = Array.isArray(parsed) ? parsed : parsed?.templates;
  if (!Array.isArray(list)) {
    throw new Error('File JSON không đúng định dạng danh sách template.');
  }

  const valid = list.filter(
    (item): item is ThumbnailTemplate =>
      Boolean(item && typeof item.name === 'string' && item.design && Array.isArray(item.design.layers)),
  );
  if (valid.length === 0) {
    throw new Error('Không tìm thấy template hợp lệ nào trong file JSON.');
  }

  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_TEMPLATES, 'readwrite');
    const store = tx.objectStore(STORE_TEMPLATES);
    const now = Date.now();
    for (const item of valid) {
      store.put({
        ...structuredClone(item),
        id: item.id || `tpl-${now}-${Math.random().toString(36).slice(2, 8)}`,
        category: item.category || 'Nhập từ JSON',
        updatedAt: now,
        createdAt: item.createdAt || now,
      });
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Không thể nhập template.'));
  });

  return valid.length;
}
