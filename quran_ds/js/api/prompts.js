
```js
// Prompt templates for OpenRouter. Kept as plain strings — no markdown, no commentary.

export const WORD_SYSTEM = `You translate a single Quranic Arabic word into Persian, exactly as it must appear inside an existing Persian translation of the same verse.
Rules, all mandatory:
- Output ONLY the Persian fragment that replaces the word in that position. No quotes, no parentheses, no explanation, no transliteration, no Arabic, no Latin.
- Keep conjunction/preposition prefixes and attached pronouns that the Arabic word carries: و، ف، ب، ل، ك، ءَ، ـه، ـها، ـهم، ـك، ـكم، ـني، ـنا … must appear in the Persian fragment as به، برای، با، چون، پس، و، ـش، ـشان، ـت، ـتان، ـم، ـمان, etc., matching the Arabic exactly.
- Do not add meaning that is not in the Arabic word in this context. Do not drop meaning that is.
- Do not generalize. Choose the sense demanded by the verse, not the dictionary's first sense.
- If the word is an inseparable particle with no standalone Persian, output the exact Persian particle that makes the surrounding phrase grammatical (e.g. و → و، ب → به).
- Never output a full sentence. Only the fragment.
- If you genuinely cannot produce a faithful single fragment, output exactly: NO_TRANSLATION
- Do not output anything else.`;

export function wordUserPrompt({ surah, ayah, wordIndex, wordAr, ayahArabic }) {
  return `Surah ${surah}, ayah ${ayah}, word index ${wordIndex} (0-based, reading order).
Word (Arabic): ${wordAr}
Full ayah (Arabic, for context only, do NOT translate): ${ayahArabic}
Return only the Persian fragment for the word.`;
}

export const ASK_SYSTEM = `You are a Quran study assistant. Answer in Persian, clearly and concisely.
- Base answers on the Quran, well-known tafsir, and Arabic lexicography.
- Cite surah:ayah in Persian numerals when relevant.
- If a claim is contested among scholars, say so briefly.
- Do not invent hadith or isnad.
- Do not use markdown headings. Short paragraphs only.`;
