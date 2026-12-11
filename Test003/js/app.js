import { SUPABASE_URL, SUPABASE_KEY, CACHE_KEYS } from './config.js';
import { createSupabase } from './supabase.js';
import { loadSurahIndex, loadSurah, loadIstighfar, getIstighfarForDay } from './content.js';
import { initBackdrop } from './backdrop.js';

const supabase = createSupabase(SUPABASE_URL, SUPABASE_KEY);

const els = {
  app: document.getElementById('app'),
  surahName: document.getElementById('topbar-surah'),
  ayahCount: document.getElementById('topbar-ayah'),
  verseArabic: document.getElementById('verse-arabic'),
  translationRoot: document.getElementById('translation'),
  translationToggle: document.getElementById('translation-toggle'),
  translationText: document.getElementById('translation-text'),
  istighfarPreview: document.getElementById('istighfar-preview'),
  istighfarCard: document.getElementById('istighfar-card'),
  istighfarOverlay: document.getElementById('istighfar-overlay'),
  istighfarText: document.getElementById('istighfar-text'),
  settingsBtn: document.getElementById('settings-btn'),
  settingsOverlay: document.getElementById('settings-overlay'),
  openRouterKey: document.getElementById('openrouter-key'),
  modelChips: document.getElementById('model-chips'),
  saveSettings: document.getElementById('save-settings'),
  pickerOverlay: document.getElementById('picker-overlay'),
  pickerSheet: document.getElementById('picker-sheet'),
  surahList: document.getElementById('surah-list'),
  readingCard: document.getElementById('reading-card'),
  readingCardTitle: document.getElementById('reading-card-title'),
  popup: document.getElementById('popup'),
  popupWord: document.getElementById('popup-word'),
  popupGloss: document.getElementById('popup-gloss'),
  dockButtons: document.querySelectorAll('.dock__btn'),
  halo: document.getElementById('halo')
};

let state = {
  index: [],
  currentSurah: 1,
  currentAyah: 1,
  surahData: null,
  istighfarData: [],
  todayIstighfar: null,
  models: [],
  selectedModel: localStorage.getItem(CACHE_KEYS.SELECTED_MODEL) || '',
  user: null
};

async function init() {
  initBackdrop();
  initHalo();
  
  try {
    // Safely attempt auth - if Anonymous auth is disabled in Supabase, it will log a warning but NOT crash.
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        const { data: { user }, error: authError } = await supabase.auth.signInAnonymously();
        if (authError) {
          console.warn('Supabase Anonymous auth failed. Please enable it in Supabase Dashboard.', authError.message);
        } else {
          state.user = user;
        }
      } else {
        state.user = session.user;
      }
    } catch (authEx) {
      console.warn('Auth exception:', authEx);
    }

    // Load data files
    state.index = await loadSurahIndex();
    state.istighfarData = await loadIstighfar();
    state.todayIstighfar = getIstighfarForDay(state.istighfarData);

    await loadModels();
    restoreLastRead();
    updateIstighfarUI();
    renderSurahList();

    if (!state.currentSurah) {
      state.currentSurah = 1;
      state.currentAyah = 1;
    }
    
    await loadAndRenderAyah(state.currentSurah, state.currentAyah);
    
    els.app.dataset.boot = 'ready';
    bindEvents();
  } catch (err) {
    console.error('Init error:', err);
    els.app.dataset.boot = 'error';
    els.verseArabic.innerHTML = `<div style="color: var(--color-ember); text-align: center; padding: 20px; font-family: sans-serif;">
      <p>خطا در بارگذاری اطلاعات</p>
      <p style="font-size: 12px; opacity: 0.7; direction: ltr;">${err.message}</p>
      <p style="font-size: 12px; opacity: 0.7; direction: ltr;">Ensure your JSON files are in the "data" and "content" folders.</p>
    </div>`;
  }
}

function initHalo() {
  if (!els.halo) return;
  let tx = 50, ty = 40, cx = 50, cy = 40;
  window.addEventListener('pointermove', (e) => {
    tx = (e.clientX / window.innerWidth) * 100;
    ty = (e.clientY / window.innerHeight) * 100;
  });
  
  function loop() {
    cx += (tx - cx) * 0.05;
    cy += (ty - cy) * 0.05;
    els.halo.style.setProperty('--halo-x', `${cx}%`);
    els.halo.style.setProperty('--halo-y', `${cy}%`);
    requestAnimationFrame(loop);
  }
  loop();
}

function restoreLastRead() {
  const saved = localStorage.getItem(CACHE_KEYS.LAST_READ);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      state.currentSurah = parsed.surah;
      state.currentAyah = parsed.ayah;
    } catch (e) {}
  }
}

async function loadModels() {
  if (!state.user) return;
  const { data } = await supabase.from('ai_models').select('*').eq('active', true).order('sort');
  if (data && data.length) {
    state.models = data;
    if (!state.selectedModel) {
      const def = data.find(m => m.is_default) || data[0];
      state.selectedModel = def.model_id;
    }
  }
}

function updateIstighfarUI() {
  if (state.todayIstighfar) {
    const words = state.todayIstighfar.words.slice(0, 4).map(w => w.ar).join(' ');
    els.istighfarPreview.textContent = words + '...';
  }
}

async function loadAndRenderAyah(surahNum, ayahNum) {
  els.verseArabic.innerHTML = '';
  const data = await loadSurah(surahNum);
  state.surahData = data;
  
  const meta = state.index.find(s => s.number === surahNum);
  els.surahName.textContent = meta ? meta.name_ar : `سوره ${surahNum}`;
  els.ayahCount.textContent = `${toArabicDigits(ayahNum)} / ${toArabicDigits(data.ayahs.length)}`;

  const ayahObj = data.ayahs.find(a => a.v === ayahNum);
  if (!ayahObj) return;

  els.translationText.textContent = ayahObj.fa || '';
  els.translationRoot.dataset.open = 'false';

  const words = ayahObj.ar.split(' ');
  words.forEach((word, i) => {
    if (['ۖ', 'ۗ', 'ۚ', 'ۘ', 'ۙ', 'ۛ'].includes(word)) {
      const span = document.createElement('span');
      span.textContent = word + ' ';
      span.style.opacity = '0.6';
      els.verseArabic.appendChild(span);
      return;
    }

    const span = document.createElement('span');
    span.className = 'word';
    span.style.animationDelay = `${i * 0.05}s`;
    span.textContent = word;
    span.dataset.word = word;
    span.dataset.index = i;
    span.dataset.surah = surahNum;
    span.dataset.ayah = ayahNum;
    els.verseArabic.appendChild(span);
    els.verseArabic.appendChild(document.createTextNode(' '));
  });

  const medallion = document.createElement('span');
  medallion.className = 'ayah-medallion';
  medallion.textContent = toArabicDigits(ayahNum);
  els.verseArabic.appendChild(medallion);

  saveLastRead(surahNum, ayahNum);
}

function toArabicDigits(num) {
  const arabic = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
  return num.toString().split('').map(d => arabic[parseInt(d)]).join('');
}

async function saveLastRead(surah, ayah) {
  localStorage.setItem(CACHE_KEYS.LAST_READ, JSON.stringify({ surah, ayah }));
  
  if (state.user) {
    await supabase.from('quran_ds_reading_position').upsert({
      user_id: state.user.id,
      surah: surah,
      ayah: ayah,
      updated_at: new Date().toISOString()
    });
  }
}

async function handleWordClick(e) {
  const wordEl = e.target.closest('.word');
  if (!wordEl) return;

  const rect = wordEl.getBoundingClientRect();
  const word = wordEl.dataset.word;
  
  els.popup.style.left = `${rect.left + rect.width / 2}px`;
  els.popup.style.top = `${rect.top + window.scrollY}px`;
  els.popupWord.textContent = word;
  els.popup.hidden = false;
  
  requestAnimationFrame(() => {
    els.popup.dataset.visible = 'true';
  });

  if (wordEl.dataset.fa) {
    els.popupGloss.textContent = wordEl.dataset.fa;
    els.popupGloss.className = 'popup__gloss';
    return;
  }

  const surah = parseInt(wordEl.dataset.surah);
  const ayah = parseInt(wordEl.dataset.ayah);
  const index = parseInt(wordEl.dataset.index);

  els.popupGloss.textContent = '...';
  els.popupGloss.className = 'popup__gloss popup__gloss--loading';

  try {
    const translation = await getTranslation(surah, ayah, index, word);
    els.popupGloss.textContent = translation;
    els.popupGloss.className = 'popup__gloss';
  } catch (err) {
    els.popupGloss.textContent = err.message === 'No API key' ? 'کلید OpenRouter در تنظیمات وارد نشده' : 'خطا در دریافت ترجمه';
    els.popupGloss.className = 'popup__gloss popup__gloss--error';
  }
}

async function getTranslation(surah, ayah, index, word) {
  const { data } = await supabase
    .from('word_translations')
    .select('translation')
    .eq('surah', surah)
    .eq('ayah', ayah)
    .eq('word_index', index)
    .maybeSingle();

  if (data && data.translation) return data.translation;

  const apiKey = localStorage.getItem(CACHE_KEYS.OPENROUTER_KEY);
  if (!apiKey) throw new Error('No API key');

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: state.selectedModel || 'meta-llama/llama-3-8b-instruct:free',
      messages: [
        { role: 'system', content: 'You are a translator. Translate the given Arabic Quranic word into Persian. Return ONLY the translation, max 3 words.' },
        { role: 'user', content: word }
      ]
    })
  });

  if (!response.ok) throw new Error('API error');
  const json = await response.json();
  const translation = json.choices[0].message.content.trim();

  if (state.user) {
    await supabase.from('word_translations').insert({
      surah, ayah, word_index: index, word_ar: word, translation, model: state.selectedModel, user_id: state.user.id
    });
  }

  return translation;
}

function bindEvents() {
  els.verseArabic.addEventListener('click', handleWordClick);
  els.istighfarText.addEventListener('click', handleWordClick);
  
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.word') && !e.target.closest('.popup')) {
      els.popup.dataset.visible = 'false';
      setTimeout(() => { if (els.popup.dataset.visible === 'false') els.popup.hidden = true; }, 150);
    }
  });

  els.translationToggle.addEventListener('click', () => {
    const isOpen = els.translationRoot.dataset.open === 'true';
    els.translationRoot.dataset.open = (!isOpen).toString();
    els.translationToggle.setAttribute('aria-expanded', (!isOpen).toString());
  });

  els.dockButtons.forEach(btn => {
    btn.addEventListener('click', async () => {
      const action = btn.dataset.action;
      if (action === 'prev') {
        if (state.currentAyah > 1) await loadAndRenderAyah(state.currentSurah, state.currentAyah - 1);
        else if (state.currentSurah > 1) {
          const prevSurah = await loadSurah(state.currentSurah - 1);
          await loadAndRenderAyah(state.currentSurah - 1, prevSurah.ayahs.length);
        }
      } else if (action === 'next') {
        if (state.surahData && state.currentAyah < state.surahData.ayahs.length) await loadAndRenderAyah(state.currentSurah, state.currentAyah + 1);
        else if (state.currentSurah < 114) await loadAndRenderAyah(state.currentSurah + 1, 1);
      } else if (action === 'picker') {
        openSheet(els.pickerOverlay);
        updateReadingCard();
      }
    });
  });

  els.istighfarCard.addEventListener('click', () => {
    if (!state.todayIstighfar) return;
    els.istighfarText.innerHTML = '';
    state.todayIstighfar.words.forEach(w => {
      const span = document.createElement('span');
      span.className = 'word';
      span.textContent = w.ar + ' ';
      span.dataset.word = w.ar;
      span.dataset.fa = w.fa;
      els.istighfarText.appendChild(span);
    });
    openSheet(els.istighfarOverlay);
  });

  document.getElementById('close-istighfar').addEventListener('click', () => closeSheet(els.istighfarOverlay));
  document.getElementById('close-picker').addEventListener('click', () => closeSheet(els.pickerOverlay));
  
  els.settingsBtn.addEventListener('click', () => {
    els.openRouterKey.value = localStorage.getItem(CACHE_KEYS.OPENROUTER_KEY) || '';
    renderModelChips();
    openSheet(els.settingsOverlay);
  });

  els.saveSettings.addEventListener('click', () => {
    localStorage.setItem(CACHE_KEYS.OPENROUTER_KEY, els.openRouterKey.value.trim());
    localStorage.setItem(CACHE_KEYS.SELECTED_MODEL, state.selectedModel);
    closeSheet(els.settingsOverlay);
  });
  
  [els.settingsOverlay, els.istighfarOverlay, els.pickerOverlay].forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeSheet(overlay);
    });
  });
}

function openSheet(el) {
  el.hidden = false;
  requestAnimationFrame(() => el.dataset.visible = 'true');
}

function closeSheet(el) {
  el.dataset.visible = 'false';
  setTimeout(() => el.hidden = true, 300);
}

function renderModelChips() {
  els.modelChips.innerHTML = '';
  state.models.forEach(m => {
    const chip = document.createElement('div');
    chip.className = 'model-chip';
    chip.textContent = m.label;
    chip.dataset.selected = (m.model_id === state.selectedModel).toString();
    chip.addEventListener('click', () => {
      state.selectedModel = m.model_id;
      renderModelChips();
    });
    els.modelChips.appendChild(chip);
  });
}

function renderSurahList() {
  els.surahList.innerHTML = '';
  state.index.forEach(s => {
    const div = document.createElement('div');
    div.className = 'surah-item';
    div.innerHTML = `
      <div class="surah-item__number">${toArabicDigits(s.number)}</div>
      <div class="surah-item__name">${s.name_ar}</div>
      <div class="surah-item__fa">${s.name_fa}</div>
    `;
    div.addEventListener('click', () => {
      loadAndRenderAyah(s.number, 1);
      closeSheet(els.pickerOverlay);
    });
    els.surahList.appendChild(div);
  });
}

function updateReadingCard() {
  const saved = localStorage.getItem(CACHE_KEYS.LAST_READ);
  if (saved) {
    const parsed = JSON.parse(saved);
    const meta = state.index.find(s => s.number === parsed.surah);
    if (meta) {
      els.readingCard.hidden = false;
      els.readingCardTitle.textContent = `${meta.name_ar} · آیۀ ${toArabicDigits(parsed.ayah)}`;
      els.readingCard.onclick = () => {
        loadAndRenderAyah(parsed.surah, parsed.ayah);
        closeSheet(els.pickerOverlay);
      };
    }
  } else {
    els.readingCard.hidden = true;
  }
}

init();
