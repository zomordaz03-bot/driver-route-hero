/**
 * On-device store for order photos that have not reached the server yet, so a
 * driver who closes the app in a dead zone does not have to shoot again.
 * IndexedDB (not localStorage): photos are too large for the string quota.
 * Every call fails soft — a phone without IndexedDB keeps the in-memory queue.
 */
const DB_NAME = "aho-driver-proofs";
const STORE = "pending";

let dbPromise: Promise<IDBDatabase | null> | null = null;
/** Writes run in call order, so a late "save" can never land after its "remove". */
let queue: Promise<unknown> = Promise.resolve();

function open(): Promise<IDBDatabase | null> {
  dbPromise ??= new Promise((resolve) => {
    if (typeof indexedDB === "undefined") { resolve(null); return; }
    try {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => { request.result.createObjectStore(STORE); };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

function write(work: (store: IDBObjectStore) => void): Promise<void> {
  const next = queue.then(async () => {
    const db = await open();
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE, "readwrite");
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
        work(tx.objectStore(STORE));
      } catch {
        resolve();
      }
    });
  });
  queue = next;
  return next;
}

export const proofVault = {
  save(key: string, record: unknown): Promise<void> {
    return write((store) => { store.put(record, key); });
  },
  remove(key: string): Promise<void> {
    return write((store) => { store.delete(key); });
  },
  clear(): Promise<void> {
    return write((store) => { store.clear(); });
  },
  all(): Promise<unknown[]> {
    const next = queue.then(async () => {
      const db = await open();
      if (!db) return [];
      return new Promise<unknown[]>((resolve) => {
        try {
          const request = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
          request.onsuccess = () => resolve(Array.isArray(request.result) ? request.result : []);
          request.onerror = () => resolve([]);
        } catch {
          resolve([]);
        }
      });
    });
    queue = next;
    return next;
  },
};
