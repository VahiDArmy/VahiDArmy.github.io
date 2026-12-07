/* AIFORGE — GitHub sync coordinator. */

import {
  state, publicDb, applyDb, markSynced, markSyncError, ghConfigured, emit
} from './store.js';
import { pushDb, pullDb } from './github.js';
import { toast } from './ui.js';

let busy = false;

export function isSyncing() {
  return busy;
}

function commitLabel(db) {
  const count = Object.keys(db.models || {}).length;
  const when = new Date().toISOString().slice(0, 16).replace('T', ' ');
  return `chore(db): sync ${count} models · ${when}`;
}

export async function pushNow(opts = {}) {
  if (!ghConfigured()) {
    if (!opts.silent) toast('Add a GitHub token in Settings first.', 'warn');
    return null;
  }
  if (busy) return null;
  busy = true;
  emit('sync-busy', true);
  try {
    const db = publicDb();
    const res = await pushDb(state.gh, db, opts.message || commitLabel(db));
    markSynced({
      sha: res.sha,
      updatedAt: db.updatedAt,
      commitUrl: res.commitUrl,
      commitSha: res.commit,
      message: res.message
    });
    if (!opts.silent) toast('Committed db.json to GitHub', 'ok', 3200);
    return res;
  } catch (err) {
    markSyncError(err.message || 'Push failed');
    if (!opts.silent) toast(err.message || 'Push failed', 'err', 5200);
    return null;
  } finally {
    busy = false;
    emit('sync-busy', false);
  }
}

export async function pullNow(opts = {}) {
  if (!ghConfigured()) {
    if (!opts.silent) toast('Add a GitHub token in Settings first.', 'warn');
    return null;
  }
  if (busy) {
    if (!opts.silent) toast('A sync is already running.', 'warn');
    return null;
  }
  busy = true;
  emit('sync-busy', true);
  try {
    const file = await pullDb(state.gh);
    const ok = applyDb(file.db, { includeSettings: true, sha: file.sha });
    if (!ok) throw new Error('db.json has an unexpected shape.');
    markSynced({ sha: file.sha, updatedAt: file.db.updatedAt });
    if (!opts.silent) toast('Pulled db.json from GitHub', 'ok', 3200);
    return file;
  } catch (err) {
    markSyncError(err.message || 'Pull failed');
    if (!opts.silent) toast(err.message || 'Pull failed', 'err', 5200);
    return null;
  } finally {
    busy = false;
    emit('sync-busy', false);
  }
}
