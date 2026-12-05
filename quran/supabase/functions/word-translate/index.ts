// Proposes a Persian translation for ONE Quranic word.
// The answer is only a proposal: the site saves nothing until the person confirms it.
//
// Setup in the Supabase dashboard:
//   1. Edge Functions → Deploy a new function → name it exactly "word-translate"
//   2. Paste this whole file and deploy
//   3. Edge Functions → Secrets → add OPENROUTER_API_KEY (skip if it already exists)
//
// There are no imports on purpose: nothing can fail while the function starts,
// and every failure below answers with JSON { error, detail } plus CORS headers,
// so the site can show exactly what went wrong.

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const DEFAULT_MODEL = 'openrouter/free';

const SYSTEM_PROMPT = `You translate ONE token of Quranic Arabic into Persian (Farsi).

The result is placed, exactly as you write it, into a running Persian translation of the verse, between the translations of the neighbouring tokens. So it must be the Persian equivalent of this token: nothing more and nothing less.

Rules
1. Translate everything the token contains. Arabic attaches small words directly to a token (conjunctions, prepositions, the definite article, emphatic or future particles) and attaches pronouns to its end. Every such part must appear in the Persian, in natural Persian word order. Leaving one out changes the meaning, so it is wrong.
2. Add nothing the token does not contain. Do not borrow words from neighbouring tokens. Do not explain, interpret, or give alternatives, synonyms, notes or parentheses.
3. Choose the sense the token actually has in this verse. Use the verse only to decide between possible senses.
4. For verbs keep the person, number, gender, tense and mood of the token. For nouns keep number and state.
5. Write plain, current Persian that reads naturally when joined with its neighbours. Do not copy neighbouring words from the reference translation.
6. Reply with only a JSON object: {"translation": "<Persian text>"}. The value contains Persian words only: no Latin letters, no digits, no quotation marks, brackets or colons, no final punctuation, no line breaks.`;

function reply(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

// error: a short Persian sentence for the person; detail: the raw technical reason.
function fail(status: number, error: string, detail?: string): Response {
  return reply({ error, detail }, status);
}

// Only a signed-in user may spend model quota.
async function signedInUser(req: Request): Promise<string | null> {
  const auth = req.headers.get('Authorization') ?? '';
  if (!/^bearer\s+\S+/i.test(auth)) return 'no Authorization header';
  const base = Deno.env.get('SUPABASE_URL');
  if (!base) return 'SUPABASE_URL is not available to the function';
  const apikey = Deno.env.get('SUPABASE_ANON_KEY') ?? req.headers.get('apikey') ?? '';
  const res = await fetch(`${base}/auth/v1/user`, { headers: { Authorization: auth, apikey } });
  if (!res.ok) return `auth server answered ${res.status}`;
  const user = await res.json().catch(() => null);
  return user?.id ? null : 'the token does not belong to a user';
}

function problemWith(body: any): string | null {
  if (!body || typeof body !== 'object') return 'body must be a JSON object';
  const { surah, ayah, words, index } = body;
  if (!Number.isInteger(surah) || surah < 1 || surah > 114) return 'surah must be a number from 1 to 114';
  if (!Number.isInteger(ayah) || ayah < 1) return 'ayah must be a positive number';
  if (!Array.isArray(words) || words.length < 1 || words.length > 250) return 'words must be a list of 1 to 250 items';
  if (!words.every((w: unknown) => typeof w === 'string' && w.length > 0 && w.length <= 60)) {
    return 'every word must be text of 1 to 60 characters';
  }
  if (!Number.isInteger(index) || index < 0 || index >= words.length) return 'index is outside the list of words';
  return null;
}

function extractTranslation(content: string): string | null {
  const text = content.replace(/```(?:json)?/gi, '').trim();
  const m = text.match(/\{[\s\S]*?\}/);
  if (!m) return null;
  try {
    const obj = JSON.parse(m[0]);
    if (typeof obj.translation !== 'string') return null;
    const t = obj.translation.replace(/\s+/g, ' ').trim();
    return t && t.length <= 80 ? t : null;
  } catch {
    return null;
  }
}

async function handle(req: Request): Promise<Response> {
  if (req.method !== 'POST') return fail(405, 'درخواست نامعتبر است', `method ${req.method} is not allowed`);

  const authProblem = await signedInUser(req);
  if (authProblem) return fail(401, 'برای ترجمه باید وارد حساب شوید', authProblem);

  let body: any;
  try { body = await req.json(); } catch { return fail(400, 'درخواست نامعتبر است', 'the body is not valid JSON'); }
  const problem = problemWith(body);
  if (problem) return fail(400, 'درخواست نامعتبر است', problem);

  const key = Deno.env.get('OPENROUTER_API_KEY');
  if (!key) return fail(500, 'کلید سرویس هوش مصنوعی روی سرور تنظیم نشده است', 'the secret OPENROUTER_API_KEY is not set');

  const { surah, ayah, words, index, ayahTranslation, model } = body;
  const modelId = typeof model === 'string' && /^[\w\-./:]{1,100}$/.test(model) ? model : DEFAULT_MODEL;
  const reference = typeof ayahTranslation === 'string' ? ayahTranslation.slice(0, 1500) : '';

  const userPrompt =
    `Verse ${surah}:${ayah}, tokens in order:\n` +
    words.map((w: string, i: number) => `${i + 1}. ${w}`).join('\n') +
    `\n\nTarget token: #${index + 1}  ${words[index]}\n` +
    (reference
      ? `\nReference Persian translation of the whole verse (only to help choose the sense; do not copy its wording unless it is exactly this token's meaning):\n${reference}\n`
      : '');

  let res: Response;
  try {
    res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${key}` },
      body: JSON.stringify({
        model: modelId,
        temperature: 0.1,
        max_tokens: 600, // room for models that "think" before answering
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
      }),
      signal: AbortSignal.timeout(30000),
    });
  } catch (e) {
    return fail(504, 'پاسخی از مدل نرسید', `${modelId}: ${e instanceof Error ? e.message : e}`);
  }

  const raw = await res.text();
  if (!res.ok) return fail(502, 'سرویس هوش مصنوعی خطا برگرداند', `OpenRouter ${res.status}, model ${modelId}: ${raw.slice(0, 300)}`);

  let data: any = null;
  try { data = JSON.parse(raw); } catch { /* handled below */ }
  // OpenRouter reports some provider failures inside a 200 answer
  if (data?.error) return fail(502, 'سرویس هوش مصنوعی خطا برگرداند', `OpenRouter, model ${modelId}: ${JSON.stringify(data.error).slice(0, 300)}`);

  const choice = data?.choices?.[0];
  const content = choice?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    return fail(502, 'مدل پاسخ خالی داد', `model ${data?.model ?? modelId}, finish_reason ${choice?.finish_reason ?? 'unknown'}`);
  }

  const translation = extractTranslation(content);
  if (!translation) return fail(502, 'پاسخ مدل قابل استفاده نبود', `the model said: ${content.slice(0, 200)}`);

  return reply({ translation, model: data?.model ?? modelId });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    return await handle(req);
  } catch (e) {
    // Without this, an unexpected error would answer without CORS headers and
    // the browser would only report a vague network failure.
    return fail(500, 'خطای داخلی در تابع ترجمه', e instanceof Error ? e.message : String(e));
  }
});
