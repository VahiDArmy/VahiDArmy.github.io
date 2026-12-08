/* =========================================================================
   store.js — minimal observable state container.
   ========================================================================= */

import { noop } from './utils.js';

export function createStore(initial = {}) {
  let state = { ...initial };
  const listeners = new Set();
  let batching = false;
  let pending = false;

  function notify(changed) {
    if (batching) {
      pending = true;
      return;
    }
    for (const fn of Array.from(listeners)) {
      try {
        fn(state, changed);
      } catch (err) {
        // Swallow listener errors so one bad subscriber cannot break the app.
      }
    }
  }

  function get() {
    return state;
  }

  function set(patch, meta = {}) {
    if (!patch || typeof patch !== 'object') return state;
    let changed = false;
    const next = { ...state };
    for (const key of Object.keys(patch)) {
      if (next[key] !== patch[key]) {
        next[key] = patch[key];
        changed = true;
      }
    }
    if (!changed) return state;
    const prev = state;
    state = next;
    notify({ keys: Object.keys(patch), prev, meta });
    return state;
  }

  function subscribe(fn) {
    if (typeof fn !== 'function') return noop;
    listeners.add(fn);
    try {
      fn(state, { keys: [], prev: state, meta: { initial: true } });
    } catch {
      /* ignore */
    }
    return () => listeners.delete(fn);
  }

  function batch(fn) {
    batching = true;
    try {
      fn();
    } finally {
      batching = false;
      if (pending) {
        pending = false;
        notify({ keys: [], prev: state, meta: { batched: true } });
      }
    }
  }

  function reset(next = initial) {
    state = { ...next };
    notify({ keys: ['*'], prev: {}, meta: { reset: true } });
  }

  return { get, set, subscribe, batch, reset };
}

export const store = createStore({
  boot: 'loading',
  daySerial: 0,
  dayOffset: 0,
  verse: null,
  verseIndex: -1,
  totalVerses: 0,
  activeWordIndex: -1,
  translationOpen: false,
  source: 'local',
});
