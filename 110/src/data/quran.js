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

export async function fetchSurahs(signal) {
  const res = await fetch('./content/surahs_index.json', { signal, cache: 'force-cache' });
  if (!res.ok) throw new Error('fetch surahs');
  return res.json();
}

export async function fetchSurah(n, signal) {
  const res = await fetch(`./content/${n}.json`, { signal, cache: 'force-cache' });
  if (!res.ok) throw new Error('fetch surah');
  return res.json();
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
