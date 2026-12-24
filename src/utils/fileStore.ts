import type { ProjectFileMeta } from '../types/project';

const DB_NAME = 'seamless_files_db_v1';
const STORE_NAME = 'files';
const DB_VERSION = 1;

interface StoredFileRecord {
  id: string;
  projectId: string;
  name: string;
  mimeType: string;
  size: number;
  uploadedAt: string;
  blob: Blob;
}

function openFileDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('File storage is not supported in this browser.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open file store.'));
  });
}

export async function saveProjectFile(projectId: string, file: File): Promise<ProjectFileMeta> {
  const maxBytes = 25 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(`"${file.name}" exceeds the 25 MB per-file browser storage limit.`);
  }

  const db = await openFileDb();
  const id = `file-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const uploadedAt = new Date().toISOString();
  const mimeType = file.type || 'application/octet-stream';

  const record: StoredFileRecord = {
    id,
    projectId,
    name: file.name,
    mimeType,
    size: file.size,
    uploadedAt,
    blob: file,
  };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to save file.'));
  });
  db.close();

  return {
    id,
    name: record.name,
    mimeType: record.mimeType,
    size: record.size,
    uploadedAt,
  };
}

export async function getProjectFileBlob(fileId: string): Promise<Blob | null> {
  const db = await openFileDb();
  const record = await new Promise<StoredFileRecord | undefined>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(fileId);
    req.onsuccess = () => resolve(req.result as StoredFileRecord | undefined);
    req.onerror = () => reject(req.error || new Error('Failed to read file.'));
  });
  db.close();
  return record?.blob ?? null;
}

export async function deleteProjectFileBlob(fileId: string): Promise<void> {
  try {
    const db = await openFileDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(fileId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to delete file.'));
    });
    db.close();
  } catch {
    // Ignore missing/unreadable IndexedDB entries gracefully
  }
}

export async function downloadProjectFile(meta: ProjectFileMeta): Promise<boolean> {
  const blob = await getProjectFileBlob(meta.id);
  if (!blob) return false;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = meta.name;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const val = bytes / Math.pow(1024, idx);
  return `${idx === 0 ? val : val.toFixed(1)} ${units[idx]}`;
}
