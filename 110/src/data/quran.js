const OWNER = 'vahidarmy';
const REPO = 'vahidarmy.github.io';
const BRANCH = 'master';
const PATH = '110/last-read.json';
const TOKEN_KEY = 'gh_pat_110';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setToken(t) {
  if (t && t.trim()) localStorage.setItem(TOKEN_KEY, t.trim());
  else localStorage.removeItem(TOKEN_KEY);
}

async function fetchFirstOk(urls, signal) {
  let lastErr;
  for (const url of urls) {
    try {
      const res = await fetch(url, { signal });
      if (res.ok) return await res.json();
      lastErr = new Error('HTTP ' + res.status + ' ' + url);
    } catch (e) {
      if (e && e.name === 'AbortError') throw e;
      lastErr = e;
    }
  }
  throw lastErr || new Error('fetch failed');
}

export async function fetchSurahs(signal) {
  return fetchFirstOk([
    './content/surahs_index.json',
    './content/surahs_index%20(1).json',
    './surahs_index.json',
    './surahs_index%20(1).json'
  ], signal);
}

export async function fetchSurah(n, signal) {
  return fetchFirstOk([
    `./content/${n}.json`,
    `./${n}.json`
  ], signal);
}

export async function readLastRead() {
  try {
    const res = await fetch('./last-read.json?t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || !data.surah || !data.ayah) return null;
    return data;
  } catch {
    return null;
  }
}

export async function writeLastRead(surah, ayah) {
  const token = getToken();
  if (!token) return false;

  const url = `https://api.github.com/repos/${OWNER}/${REPO}/contents/${PATH}`;
  const headers = {
    'Authorization': `Bearer ${token}`,
    'Accept': 'application/vnd.github+json',
    'Content-Type': 'application/json'
  };

  try {
    let sha;
    const getRes = await fetch(`${url}?ref=${BRANCH}&t=${Date.now()}`, { headers, cache: 'no-store' });
    if (getRes.ok) {
      const j = await getRes.json();
      sha = j.sha;
    } else if (getRes.status !== 404) {
      return false;
    }

    const payload = {
      surah: Number(surah),
      ayah: Number(ayah),
      updatedAt: new Date().toISOString()
    };

    const body = {
      message: `last-read: ${payload.surah}:${payload.ayah}`,
      content: btoa(unescape(encodeURIComponent(JSON.stringify(payload, null, 2)))),
      branch: BRANCH
    };
    if (sha) body.sha = sha;

    const putRes = await fetch(url, {
      method: 'PUT',
      headers,
      body: JSON.stringify(body)
    });
    return putRes.ok;
  } catch {
    return false;
  }
}
