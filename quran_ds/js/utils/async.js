
```js
export function debounce(fn, ms = 150) {
  let t = null;
  function wrapped(...args) {
    clearTimeout(t);
    t = setTimeout(() => {
      t = null;
      fn.apply(this, args);
    }, ms);
  }
  wrapped.cancel = () => { clearTimeout(t); t = null; };
  wrapped.flush = function (...args) {
    if (t != null) { clearTimeout(t); t = null; fn.apply(this, args); }
  };
  return wrapped;
}

export function throttle(fn, ms = 100) {
  let last = 0;
  let pendingArgs = null;
  let timer = null;
  return function throttled(...args) {
    const now = Date.now();
    const remaining = ms - (now - last);
    if (remaining <= 0) {
      last = now;
      fn.apply(this, args);
    } else {
      pendingArgs = args;
      if (timer == null) {
        timer = setTimeout(() => {
          timer = null;
          last = Date.now();
          const a = pendingArgs;
          pendingArgs = null;
          fn.apply(this, a);
        }, remaining);
      }
    }
  };
}

export function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

export function withTimeout(promise, ms, label = 'timeout') {
  if (!ms || ms <= 0) return promise;
  let timer = null;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(label);
      err.code = 'TIMEOUT';
      reject(err);
    }, ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export async function retry(fn, { attempts = 3, baseDelay = 400, onError } = {}) {
  let lastErr = null;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn(i);
    } catch (err) {
      lastErr = err;
      if (onError) onError(err, i);
      if (err && err.fatal) throw err;
      if (i < attempts - 1) {
        const delay = baseDelay * Math.pow(2, i) + Math.random() * 120;
        await sleep(delay);
      }
    }
  }
  throw lastErr;
}

export function once(fn) {
  let called = false;
  let value;
  return (...args) => {
    if (!called) { called = true; value = fn(...args); }
    return value;
  };
}

export function idb() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('IndexedDB unavailable'));
    const req = indexedDB.open('qrn_ds', 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('content')) db.createObjectStore('content');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function idbGet(key) {
  try {
    const db = await idb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('content', 'readonly');
      const store = tx.objectStore('content');
      const r = store.get(key);
      r.onsuccess = () => resolve(r.result ?? null);
      r.onerror = () => reject(r.error);
    });
  } catch {
    return null;
  }
}

export async function idbSet(key, value) {
  try {
    const db = await idb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction('content', 'readwrite');
      tx.objectStore('content').put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return true;
  } catch {
    return false;
  }
}
