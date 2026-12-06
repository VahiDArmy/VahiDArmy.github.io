/* AI Key Lab — IndexedDB storage layer
   Stores:
   - settings    : vault metadata (salt, verifier, preferences)
   - secrets     : encrypted API key envelopes (one per key)
   - providers   : cached provider model lists / metadata
   - folders     : chat folders
   - threads     : chat threads (with model provenance, pinning state)
   - messages    : chat messages (with reasoning traces, model slug)
   - prompts     : prompt library
   - testResults : Test Lab results

   Uses native IndexedDB (no Dexie, no build step).
   All IDs are string ULIDs generated client-side.
*/

const DB_NAME = 'ai-key-lab';
const DB_VERSION = 1;

let dbPromise = null;

/* ------------------------------------------------------------------ */
/* ULID-ish ID generator (monotonic, URL-safe, sortable)               */
/* ------------------------------------------------------------------ */
const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
let lastTime = 0;
let lastRand = null;

export function ulid() {
  const now = Date.now();
  if (now === lastTime && lastRand) {
    // Increment random part
    const arr = lastRand.split('');
    let i = arr.length - 1;
    while (i >= 0) {
      const idx = B32.indexOf(arr[i]);
      if (idx < B32.length - 1) {
        arr[i] = B32[idx + 1];
        break;
      }
      arr[i] = '0';
      i--;
    }
    lastRand = arr.join('');
  } else {
    lastTime = now;
    const bytes = crypto.getRandomValues(new Uint8Array(10));
    lastRand = Array.from(bytes).map((b) => B32[b % 32]).join('');
  }
  const timePart = now.toString(32).toUpperCase().padStart(10, '0');
  return timePart + lastRand;
}

/* ------------------------------------------------------------------ */
/* Open / upgrade                                                      */
/* ------------------------------------------------------------------ */
export function openDB() {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = (event) => {
      const db = req.result;
      const oldVersion = event.oldVersion;

      // settings: key -> value (vault salt, verifier, prefs)
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'key' });
      }

      // secrets: encrypted key envelopes
      if (!db.objectStoreNames.contains('secrets')) {
        const store = db.createObjectStore('secrets', { keyPath: 'id' });
        store.createIndex('provider', 'provider', { unique: false });
        store.createIndex('label', 'label', { unique: false });
      }

      // providers: cached model lists
      if (!db.objectStoreNames.contains('providers')) {
        db.createObjectStore('providers', { keyPath: 'id' });
      }

      // folders
      if (!db.objectStoreNames.contains('folders')) {
        db.createObjectStore('folders', { keyPath: 'id' });
      }

      // threads
      if (!db.objectStoreNames.contains('threads')) {
        const store = db.createObjectStore('threads', { keyPath: 'id' });
        store.createIndex('folderId', 'folderId', { unique: false });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
        store.createIndex('pinned', 'pinned', { unique: false });
      }

      // messages
      if (!db.objectStoreNames.contains('messages')) {
        const store = db.createObjectStore('messages', { keyPath: 'id' });
        store.createIndex('threadId', 'threadId', { unique: false });
        store.createIndex('createdAt', 'createdAt', { unique: false });
        store.createIndex('thread_time', ['threadId', 'createdAt'], { unique: false });
      }

      // prompts
      if (!db.objectStoreNames.contains('prompts')) {
        const store = db.createObjectStore('prompts', { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
        store.createIndex('tags', 'tags', { unique: false, multiEntry: true });
      }

      // testResults
      if (!db.objectStoreNames.contains('testResults')) {
        const store = db.createObjectStore('testResults', { keyPath: 'id' });
        store.createIndex('keyId', 'keyId', { unique: false });
        store.createIndex('createdAt', 'createdAt', { unique: false });
        store.createIndex('batchId', 'batchId', { unique: false });
      }
    };

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

  return dbPromise;
}

/* ------------------------------------------------------------------ */
/* Generic helpers                                                     */
/* ------------------------------------------------------------------ */
function tx(db, stores, mode = 'readonly') {
  return db.transaction(stores, mode);
}

function reqAsPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function get(storeName, key) {
  const db = await openDB();
  return reqAsPromise(tx(db, [storeName]).objectStore(storeName).get(key));
}

async function put(storeName, value) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const t = tx(db, [storeName], 'readwrite');
    t.objectStore(storeName).put(value);
    t.oncomplete = () => resolve(value);
    t.onerror = () => reject(t.error);
  });
}

async function del(storeName, key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const t = tx(db, [storeName], 'readwrite');
    t.objectStore(storeName).delete(key);
    t.oncomplete = () => resolve(true);
    t.onerror = () => reject(t.error);
  });
}

async function getAll(storeName) {
  const db = await openDB();
  return reqAsPromise(tx(db, [storeName]).objectStore(storeName).getAll());
}

async function getAllByIndex(storeName, indexName, query) {
  const db = await openDB();
  const store = tx(db, [storeName]).objectStore(storeName);
  return reqAsPromise(store.index(indexName).getAll(query));
}

async function count(storeName) {
  const db = await openDB();
  return reqAsPromise(tx(db, [storeName]).objectStore(storeName).count());
}

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */
export async function getSetting(key, fallback = null) {
  const row = await get('settings', key);
  return row ? row.value : fallback;
}

export async function setSetting(key, value) {
  return put('settings', { key, value });
}

export async function getAllSettings() {
  const rows = await getAll('settings');
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

/* ------------------------------------------------------------------ */
/* Secrets (encrypted API keys)                                        */
/* ------------------------------------------------------------------ */
export async function putSecret(secret) {
  return put('secrets', secret);
}

export async function getSecret(id) {
  return get('secrets', id);
}

export async function listSecrets() {
  return getAll('secrets');
}

export async function listSecretsByProvider(provider) {
  return getAllByIndex('secrets', 'provider', provider);
}

export async function deleteSecret(id) {
  return del('secrets', id);
}

export async function countSecrets() {
  return count('secrets');
}

/* ------------------------------------------------------------------ */
/* Providers (cached model metadata)                                   */
/* ------------------------------------------------------------------ */
export async function putProvider(provider) {
  return put('providers', provider);
}

export async function getProvider(id) {
  return get('providers', id);
}

export async function listProviders() {
  return getAll('providers');
}

/* ------------------------------------------------------------------ */
/* Folders                                                             */
/* ------------------------------------------------------------------ */
export async function putFolder(folder) {
  return put('folders', folder);
}

export async function listFolders() {
  return getAll('folders');
}

export async function deleteFolder(id) {
  return del('folders', id);
}

/* ------------------------------------------------------------------ */
/* Threads                                                             */
/* ------------------------------------------------------------------ */
export async function putThread(thread) {
  return put('threads', thread);
}

export async function getThread(id) {
  return get('threads', id);
}

export async function listThreads() {
  return getAll('threads');
}

export async function listThreadsByFolder(folderId) {
  return getAllByIndex('threads', 'folderId', folderId);
}

export async function deleteThread(id) {
  return del('threads', id);
}

/* ------------------------------------------------------------------ */
/* Messages                                                            */
/* ------------------------------------------------------------------ */
export async function putMessage(message) {
  return put('messages', message);
}

export async function listMessagesByThread(threadId) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const store = tx(db, ['messages']).objectStore('messages');
    const idx = store.index('thread_time');
    const range = IDBKeyRange.bound([threadId, 0], [threadId, Infinity]);
    const req = idx.getAll(range);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteMessagesByThread(threadId) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const t = tx(db, ['messages'], 'readwrite');
    const store = t.objectStore('messages');
    const idx = store.index('threadId');
    const req = idx.openCursor(IDBKeyRange.only(threadId));
    req.onsuccess = () => {
      const cursor = req.result;
      if (cursor) {
        cursor.delete();
        cursor.continue();
      }
    };
    t.oncomplete = () => resolve(true);
    t.onerror = () => reject(t.error);
  });
}

/* ------------------------------------------------------------------ */
/* Prompts                                                             */
/* ------------------------------------------------------------------ */
export async function putPrompt(prompt) {
  return put('prompts', prompt);
}

export async function listPrompts() {
  return getAll('prompts');
}

export async function deletePrompt(id) {
  return del('prompts', id);
}

/* ------------------------------------------------------------------ */
/* Test results                                                        */
/* ------------------------------------------------------------------ */
export async function putTestResult(result) {
  return put('testResults', result);
}

export async function listTestResultsByKey(keyId) {
  return getAllByIndex('testResults', 'keyId', keyId);
}

export async function listTestResultsByBatch(batchId) {
  return getAllByIndex('testResults', 'batchId', batchId);
}

export async function listAllTestResults() {
  return getAll('testResults');
}

/* ------------------------------------------------------------------ */
/* Workspace export / import                                           */
/* ------------------------------------------------------------------ */
export async function exportWorkspace() {
  const [settings, secrets, folders, threads, messages, prompts, testResults] = await Promise.all([
    getAll('settings'),
    getAll('secrets'),
    getAll('folders'),
    getAll('threads'),
    getAll('messages'),
    getAll('prompts'),
    getAll('testResults'),
  ]);

  return {
    version: DB_VERSION,
    exportedAt: new Date().toISOString(),
    app: 'ai-key-lab',
    data: { settings, secrets, folders, threads, messages, prompts, testResults },
  };
}

export async function importWorkspace(payload) {
  if (!payload || payload.app !== 'ai-key-lab' || !payload.data) {
    throw new Error('Not a valid AI Key Lab workspace export');
  }
  const { settings = [], secrets = [], folders = [], threads = [], messages = [], prompts = [], testResults = [] } = payload.data;

  const db = await openDB();
  const storeNames = ['settings', 'secrets', 'folders', 'threads', 'messages', 'prompts', 'testResults'];
  const t = db.transaction(storeNames, 'readwrite');

  // Clear existing data first? No — import merges. Caller can clear manually if needed.
  settings.forEach((r) => t.objectStore('settings').put(r));
  secrets.forEach((r) => t.objectStore('secrets').put(r));
  folders.forEach((r) => t.objectStore('folders').put(r));
  threads.forEach((r) => t.objectStore('threads').put(r));
  messages.forEach((r) => t.objectStore('messages').put(r));
  prompts.forEach((r) => t.objectStore('prompts').put(r));
  testResults.forEach((r) => t.objectStore('testResults').put(r));

  return new Promise((resolve, reject) => {
    t.oncomplete = () => resolve({ imported: settings.length + secrets.length + threads.length });
    t.onerror = () => reject(t.error);
  });
}

/* ------------------------------------------------------------------ */
/* Clear everything (danger zone)                                      */
/* ------------------------------------------------------------------ */
export async function clearAll() {
  const db = await openDB();
  const storeNames = ['settings', 'secrets', 'providers', 'folders', 'threads', 'messages', 'prompts', 'testResults'];
  const t = db.transaction(storeNames, 'readwrite');
  storeNames.forEach((name) => t.objectStore(name).clear());
  return new Promise((resolve, reject) => {
    t.oncomplete = () => resolve(true);
    t.onerror = () => reject(t.error);
  });
}
