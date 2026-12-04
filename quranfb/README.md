# قرآن کریم · مصحف شخصی

An RTL Persian Quran site built with **vanilla JavaScript only** (ES modules, no framework, no build step), hosted on GitHub Pages, with Supabase as the backend and OpenRouter free models for exact, in-context word translation.

---

## What is here

| Page | Route | What it does |
| --- | --- | --- |
| خانه | `?page=home` | Opens the reader at the last verse you read (first verse of the Quran before any reading) |
| سوره‌ها | `?page=surahs` | All 114 surahs with live search and مکی/مدنی filters |
| خواندن | `?page=read&s=2&a=5` | Verse reader: Arabic text, hidden translation, word translation, zoom, jump |
| ذخیره‌ها | `?page=saved` | The signed-in account's saved word meanings |
| تنظیمات | `?page=settings` | Reading preferences, OpenRouter key, AI model manager, Supabase connection |

Design: dark obsidian + gold (light parchment theme available), Vazirmatn for the interface, Amiri Quran / Scheherazade New for the Quranic text, sticky reader toolbar, reading progress, keyboard shortcuts (`/` focus search, `Esc` close panels).

---

## The word translation feature

Translation is **hidden by default**. Tapping an Arabic word asks the AI for the meaning of *that one word inside that one verse*.

The hard requirement is that the answer can be dropped into the official translation without breaking the sentence:

- The model receives the Arabic verse, the official Persian translation of it, the target word and its neighbours.
- It must return **a verbatim substring of that official translation** — no dictionary glosses, no synonym lists, no added or missing words.
- For example, for `وَبِمَعْصِيَتِي` the only acceptable answer is `و به خاطر معصیت من`; `گناه، معصیت` or anything else breaks the sentence.
- The app validates every answer against the translation. If it is not found verbatim, it asks the model once more with a stricter hint; if it still fails, the result is shown but flagged «نیازمند بازبینی» together with the reference translation.
- Results are saved to Supabase and mirrored in `localStorage`, so revisits are instant. **«ترجمهٔ مجدد»** re-runs the model and overwrites the saved row.

---

## Content folder

Surah files live in `content/` as `1.json` … `114.json`, plus a generated `index.json` manifest. Shape of a surah file:

```json
{
  "number": 1,
  "name_fa": "فاتحه",
  "name_ar": "سُوْرَةُ الْفَاتِحَةِ",
  "name_en": "The Opening",
  "revelation": "مکی",
  "ayah_count": 7,
  "ayahs": [
    { "a": 1, "v": 1, "ar": "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ", "fa": "به نام خداوند رحمتگر مهربان" }
  ]
}
```

Notes:

- `a` is the surah number, `v` the verse number.
- The basmala may be folded into the first verse's `ar` (as in 59:1). The reader detects and lifts it into the decorative basmala line automatically; surah 1 is left untouched.
- This repo ships `content/1.json` and `content/59.json` as samples so the site runs immediately. Copy your full `1.json` … `114.json` in, then rebuild the manifest from your own files:

```bash
npm run build-index
```

That rewrites `content/index.json` from your files, so names, revelation and ayah counts always come from your content. Any surah whose file is missing shows a friendly notice instead of failing.

---

## Run locally

```bash
npm run serve          # python3 -m http.server 5173
# open http://localhost:5173
```

No dependencies to install — everything is static.

---

## Deploy to GitHub Pages

1. Push this repository to GitHub.
2. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
3. Push to `main`. `.github/workflows/pages.yml` publishes the site.

Routing uses query strings (`?page=…`, `?s=…`) rather than hash routes, so it works on Pages without a `404.html` fallback, and the Supabase email link never collides with the app's routes. Relative links work from a project page (`/repo-name/`) too.

---

## Supabase setup

1. Create a project, then run **[`supabase/schema.sql`](supabase/schema.sql)** in **SQL Editor** once. It creates:
   - `ai_models` — general, no prefix: free OpenRouter models with capabilities, activation and reasoning flags.
   - `qrn_fb_word_meanings` — the user's saved word meanings, protected by per-user RLS.
2. **Authentication → URL Configuration**: set *Site URL* to your Pages URL and add both the Pages URL and `http://localhost:5173` to *Redirect URLs* (magic links need this). Keep the email provider enabled.
3. Put the project URL and the **publishable key** in **تنظیمات → اتصال Supabase**. The key is stored only in this browser's `localStorage`. If you would rather bake it into the build, fill `supabaseKey` in [`assets/js/config.js`](assets/js/config.js) yourself — a publishable key is a client key by design, but keep it out of public forks you do not control.

Reading works without Supabase. Signing in (email magic link, no passwords) is needed to save word meanings and to manage the model table.

---

## AI setup (OpenRouter)

1. Create a key at <https://openrouter.ai/keys>.
2. Paste it in **تنظیمات → کلید OpenRouter** (stored in `localStorage` only, never committed).
3. **مدیر مدل‌ها → دریافت مدل‌های رایگان** fetches Every OpenRouter model whose prompt *and* completion price are `0`, stores them in `ai_models`, and lets you:
   - activate / deactivate a model (inactive models disappear from the picker),
   - delete a model row (fetch again later to restore it),
   - choose the default model,
   - toggle reasoning per model; reasoning-required models always send `reasoning.enabled`, and «استدلال خودکار» enables it for models that merely support it.

Requests go straight from the browser to OpenRouter with your key, since GitHub Pages has no server. The model shown after a call is the one OpenRouter actually returned, which matters when the free router picks a specific model.

---

## File map

```
index.html
assets/css/styles.css          design system: tokens, layout, reader, sheet, forms
assets/js/config.js            Supabase URL/table names, content base, OpenRouter
assets/js/store.js             settings, reading position, local meaning cache
assets/js/ui.js                escaping, Persian digits, icons, toasts, sheets
assets/js/data.js              manifest, surah loading, basmala, tokenising
assets/js/supabase.js          auth, ai_models and word-meaning data access
assets/js/ai.js                OpenRouter prompt, exactness validation, model sync
assets/js/auth.js              session state, magic-link and account sheets
assets/js/cards.js             surah card renderers
assets/js/app.js               chrome, router, theme, keyboard
assets/js/views/*.js           surahs, reader, saved, settings
content/                       surah JSON files + generated index.json
supabase/schema.sql            tables, RLS and grants
tools/build-index.mjs          rebuilds content/index.json from your files
.github/workflows/pages.yml    GitHub Pages deployment
```
