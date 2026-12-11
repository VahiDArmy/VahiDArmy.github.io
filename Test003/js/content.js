export async function loadSurahIndex() {
  const res = await fetch('data/surahs_index.json');
  if (!res.ok) throw new Error(`Failed to load index: ${res.status}`);
  return res.json();
}

export async function loadSurah(number) {
  const res = await fetch(`data/${number}.json`);
  if (!res.ok) throw new Error(`Failed to load surah ${number}: ${res.status}`);
  return res.json();
}

export async function loadIstighfar() {
  const res = await fetch('content/verses.json');
  if (!res.ok) throw new Error(`Failed to load istighfar: ${res.status}`);
  const data = await res.json();
  return data.sections;
}

export function getIstighfarForDay(sections) {
  if (!sections || !sections.length) return null;
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const diff = now - start;
  const oneDay = 1000 * 60 * 60 * 24;
  const dayOfYear = Math.floor(diff / oneDay);
  
  const index = dayOfYear % sections.length;
  return sections[index];
}
