/*
  File bytes for submissions, kept in the browser's IndexedDB.
  localStorage only holds ~5 MB of text, so the store keeps just the metadata
  (name, size, thumbnail) and the files themselves live here.
  In the Supabase version this is the private "submissions" Storage bucket (see schema.sql).
*/

const DB_NAME = "devcrew-files";
const STORE = "files";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => { db.close(); resolve(req ? req.result : undefined); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

export const saveFile = (id: string, file: Blob) => run("readwrite", (s) => { s.put(file, id); });
export const getFile = (id: string) => run<Blob>("readonly", (s) => s.get(id));
export const deleteFiles = (ids: string[]) => run("readwrite", (s) => { ids.forEach((id) => s.delete(id)); });

/** Deletes every stored file whose id is not in the list. */
export const keepOnlyFiles = (ids: string[]) => run("readwrite", (s) => {
  const keep = new Set<IDBValidKey>(ids);
  const keys = s.getAllKeys();
  keys.onsuccess = () => keys.result.forEach((k) => { if (!keep.has(k)) s.delete(k); });
});

/** Small JPEG thumbnail (max 480px) so image submissions can be previewed from the list without loading the file. */
export async function makeThumbnail(file: File, max = 480): Promise<string | undefined> {
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml") return undefined;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return canvas.toDataURL("image/jpeg", 0.8);
  } catch {
    return undefined; // unreadable image: still attach it, just without a preview
  }
}

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
