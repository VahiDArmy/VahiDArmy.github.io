
```js
import { STORAGE_PREFIX } from '../config.js';

function fullKey(key) {
  return key.startsWith(STORAGE_PREFIX) ? key : STORAGE_PREFIX + key;
}

export function getItem(key, fallback = null) {
  try {
    const raw = localStorage.getItem(fullKey(key));
    if (raw == null) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function setItem(key, value) {
  try {
    localStorage.setItem(fullKey(key), JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeItem(key) {
  try {
    localStorage.removeItem(fullKey(key));
    return true;
  } catch {
    return false;
  }
}

export function hasItem(key) {
  try {
    return localStorage.getItem(fullKey(key)) != null;
  } catch {
    return false;
  }
}

export function keysWithPrefix(prefix) {
  const out = [];
  const full = fullKey(prefix);
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(full)) out.push(k.slice(full.length));
    }
  } catch {
    return [];
  }
  return out;
}

export function clearAll() {
  try {
    const remove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(STORAGE_PREFIX)) remove.push(k);
    }
    remove.forEach((k) => localStorage.removeItem(k));
    return true;
  } catch {
    return false;
  }
}
