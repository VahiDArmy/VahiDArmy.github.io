/* AIFORGE — GitHub Contents API.
   The PAT is kept in localStorage and only used browser -> api.github.com.  */

const API = 'https://api.github.com';
const VERSION = '2022-11-28';

function headers(token) {
  return {
    Authorization: 'Bearer ' + token,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': VERSION,
    'Content-Type': 'application/json'
  };
}

function ensureConfig(cfg) {
  if (!cfg || !cfg.token) throw new Error('Add a GitHub token in Settings first.');
  if (!cfg.owner || !cfg.repo) throw new Error('Set the repository owner and name.');
  if (!cfg.path) throw new Error('Set the database file path.');
}

async function request(url, opts = {}, timeout = 25000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(new DOMException('GitHub request timed out', 'TimeoutError')), timeout);
  try {
    return await fetch(url, { ...opts, signal: ctrl.signal });
  } catch (err) {
    if (err.name === 'TimeoutError') throw new Error('GitHub took too long to respond.');
    if (err.name === 'AbortError') throw new Error('GitHub request was cancelled.');
    throw new Error('Could not reach GitHub. Check your connection.');
  } finally {
    clearTimeout(timer);
  }
}

async function ghError(res) {
  let text = '';
  try {
    text = await res.text();
  } catch (_) {}
  let message = res.statusText || 'GitHub ' + res.status;
  try {
    const json = JSON.parse(text);
    message = json.message || message;
    if (json.errors && json.errors.length) {
      message += ': ' + json.errors.map((e) => e.message || e.code).join(', ');
    }
    if (res.status === 401) message = 'That token is invalid or expired.';
    if (res.status === 403) message = 'The token is missing Contents permission for this repo.';
    if (res.status === 404) message = 'Repository or file not found. Check owner, repo and branch.';
    if (res.status === 409 || /does not match/i.test(message)) {
      message = 'The file changed on GitHub since the last pull. Pull, then push again.';
    }
  } catch (_) {
    if (text && text.length < 200) message = text.trim();
  }
  const err = new Error(message);
  err.status = res.status;
  return err;
}

export function b64encode(text) {
  const bytes = new TextEncoder().encode(String(text));
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function b64decode(value) {
  const clean = String(value || '').replace(/\s/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function encodePath(path) {
  return String(path)
    .split('/')
    .map((part) => encodeURIComponent(part))
    .join('/');
}

export function repoUrl(cfg) {
  if (!cfg || !cfg.owner || !cfg.repo) return '';
  return `https://github.com/${cfg.owner}/${cfg.repo}`;
}

export function fileUrl(cfg) {
  if (!repoUrl(cfg)) return '';
  const branch = cfg.branch || 'master';
  return `${repoUrl(cfg)}/blob/${encodeURIComponent(branch)}/${encodePath(cfg.path || 'db.json')}`;
}

export async function whoami(token) {
  if (!token) throw new Error('Add a GitHub token first.');
  const res = await request(`${API}/user`, { headers: headers(token) });
  if (!res.ok) throw await ghError(res);
  const json = await res.json();
  return { login: json.login, name: json.name, avatar: json.avatar_url };
}

export async function testRepo(cfg) {
  ensureConfig(cfg);
  const res = await request(`${API}/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}`, {
    headers: headers(cfg.token)
  });
  if (!res.ok) throw await ghError(res);
  const repo = await res.json();

  let file = null;
  try {
    file = await readFile(cfg);
  } catch (err) {
    file = { error: err.message };
  }

  return {
    repo: {
      fullName: repo.full_name,
      private: repo.private,
      defaultBranch: repo.default_branch,
      url: repo.html_url,
      permissions: repo.permissions || null
    },
    file
  };
}

export async function readFile(cfg) {
  ensureConfig(cfg);
  const url =
    `${API}/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/` +
    `${encodePath(cfg.path)}?ref=${encodeURIComponent(cfg.branch || 'master')}&t=${Date.now()}`;
  const res = await request(url, { headers: headers(cfg.token) });
  if (res.status === 404) return null;
  if (!res.ok) throw await ghError(res);
  const json = await res.json();
  if (Array.isArray(json)) throw new Error('That path is a folder, not a file.');
  if (!json.content && json.size > 1000000) throw new Error('The file is too large for the Contents API.');
  const raw = json.content ? b64decode(json.content) : '';
  let db = null;
  if (raw) {
    try {
      db = JSON.parse(raw);
    } catch (_) {
      throw new Error('db.json on GitHub is not valid JSON.');
    }
  }
  return { db, sha: json.sha, raw, url: json.html_url, size: json.size };
}

export async function pushDb(cfg, db, message) {
  ensureConfig(cfg);
  const content = typeof db === 'string' ? db : JSON.stringify(db, null, 2) + '\n';
  const commitMessage = message || 'chore(db): sync AIFORGE registry and settings';

  for (let attempt = 0; attempt < 2; attempt++) {
    let existing = null;
    try {
      existing = await readFile(cfg);
    } catch (err) {
      if (err.status !== 404) throw err;
    }
    const body = {
      message: commitMessage,
      content: b64encode(content),
      branch: cfg.branch || 'master'
    };
    if (existing && existing.sha) body.sha = existing.sha;

    const res = await request(
      `${API}/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${encodePath(cfg.path)}`,
      { method: 'PUT', headers: headers(cfg.token), body: JSON.stringify(body) },
      30000
    );

    if (res.status === 409 && attempt === 0) {
      await new Promise((r) => setTimeout(r, 450));
      continue;
    }
    if (!res.ok) throw await ghError(res);

    const json = await res.json();
    return {
      sha: json.content ? json.content.sha : null,
      commit: json.commit ? json.commit.sha : null,
      commitUrl: json.commit ? json.commit.html_url : null,
      fileUrl: json.content ? json.content.html_url : null,
      message: commitMessage
    };
  }
  throw new Error('The file kept changing on GitHub. Pull and try again.');
}

export async function pullDb(cfg) {
  const file = await readFile(cfg);
  if (!file || !file.db) throw new Error('No db.json found at that path on the branch.');
  return file;
}
