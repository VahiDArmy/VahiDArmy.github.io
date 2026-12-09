/* ============================================================================
   OS REVIEW — APP LOGIC
   Vanilla JS + Supabase
   ============================================================================ */

(function () {
  "use strict";

  /* ------------------------------------------------------------------ */
  /* CONFIG                                                             */
  /* ------------------------------------------------------------------ */
  const SUPABASE_URL = "https://ummhohozmpwltbgeczsf.supabase.co";
  const SUPABASE_KEY = "sb_publishable_WcK2pmYMMu61z0KUub5jLA_KSxGpQD6";
  const TABLE = "os_review_items";

  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true },
  });

  /* ------------------------------------------------------------------ */
  /* CONSTANTS                                                          */
  /* ------------------------------------------------------------------ */
  const RATINGS = {
    good: { emoji: "\u{1F924}", label: "خوب", cls: "good" },
    bad: { emoji: "\u{1F62E}\u200D\u{1F4A8}", label: "بد", cls: "bad" },
    awful: { emoji: "\u2620\uFE0F", label: "افتضاح", cls: "awful" },
  };

  const FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

  /* ------------------------------------------------------------------ */
  /* STATE                                                              */
  /* ------------------------------------------------------------------ */
  const state = {
    user: null,
    items: [],
    filtered: [],
    query: "",
    editingId: null,
    selectedRating: null,
    ctxItem: null,
    loginMode: "signin", // "signin" | "signup"
    busy: false,
  };

  /* ------------------------------------------------------------------ */
  /* DOM CACHE                                                          */
  /* ------------------------------------------------------------------ */
  const el = {};
  function cacheDom() {
    el.loginScreen = document.getElementById("login-screen");
    el.loginForm = document.getElementById("login-form");
    el.loginEmail = document.getElementById("login-email");
    el.loginPassword = document.getElementById("login-password");
    el.loginSubmit = document.getElementById("login-submit");
    el.loginToggle = document.getElementById("login-toggle");
    el.loginError = document.getElementById("login-error");

    el.app = document.getElementById("app");
    el.search = document.getElementById("search");
    el.searchClear = document.getElementById("search-clear");
    el.addBtn = document.getElementById("add-btn");
    el.logoutBtn = document.getElementById("logout-btn");

    el.tbody = document.getElementById("tbody");
    el.emptyState = document.getElementById("empty-state");
    el.loadingState = document.getElementById("loading-state");

    el.modal = document.getElementById("modal");
    el.modalTitle = document.getElementById("modal-title");
    el.modalClose = document.getElementById("modal-close");
    el.modalCancel = document.getElementById("modal-cancel");
    el.itemForm = document.getElementById("item-form");
    el.modalSubmit = document.getElementById("modal-submit");
    el.fTitle = document.getElementById("f-title");
    el.fPlatform = document.getElementById("f-platform");
    el.fSeller = document.getElementById("f-seller");
    el.ratingGroup = document.getElementById("rating-group");
    el.duplicateWarning = document.getElementById("duplicate-warning");

    el.ctxMenu = document.getElementById("ctx-menu");
    el.reveal = document.getElementById("reveal");
    el.revealEmoji = el.reveal.querySelector(".reveal-emoji");
    el.toast = document.getElementById("toast");
  }

  /* ------------------------------------------------------------------ */
  /* UTILS                                                              */
  /* ------------------------------------------------------------------ */
  function toFa(input) {
    return String(input).replace(/[0-9]/g, (d) => FA_DIGITS[+d]);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function debounce(fn, ms) {
    let timer = null;
    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), ms);
    };
  }

  function normalize(str) {
    return String(str || "")
      .trim()
      .toLowerCase()
      .replace(/\u200c/g, " ") // ZWNJ to space
      .replace(/\s+/g, " ");
  }

  const jalaliFormatter = (() => {
    try {
      return new Intl.DateTimeFormat("fa-IR", {
        calendar: "persian",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      });
    } catch (_) {
      return null;
    }
  })();

  function toJalali(isoString) {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return "";
    if (jalaliFormatter) {
      try {
        return jalaliFormatter.format(d);
      } catch (_) {
        /* fall through */
      }
    }
    // Fallback: Gregorian with Persian digits
    const y = toFa(d.getFullYear());
    const m = toFa(String(d.getMonth() + 1).padStart(2, "0"));
    const day = toFa(String(d.getDate()).padStart(2, "0"));
    return `${y}/${m}/${day}`;
  }

  function highlightMatch(text, query) {
    const safe = escapeHtml(text);
    if (!query) return safe;
    const trimmed = query.trim();
    if (!trimmed) return safe;
    try {
      const re = new RegExp(`(${escapeRegex(trimmed)})`, "gi");
      return safe.replace(re, '<mark class="hl">$1</mark>');
    } catch (_) {
      return safe;
    }
  }

  /* ------------------------------------------------------------------ */
  /* AUDIO (Web Audio API synthesis)                                    */
  /* ------------------------------------------------------------------ */
  const Audio = {
    ctx: null,
    ensure() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    },

    tone(freq, dur, type, gain, delay, target) {
      const ctx = this.ctx;
      if (!ctx) return;
      const t0 = ctx.currentTime + (delay || 0);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(gain || 0.15, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(target || ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    },

    playGood() {
      const ctx = this.ensure();
      if (!ctx) return;
      // Bright ascending arpeggio: C5 - E5 - G5 - C6
      this.tone(523.25, 0.18, "sine", 0.16, 0.0);
      this.tone(659.25, 0.18, "sine", 0.15, 0.08);
      this.tone(783.99, 0.22, "sine", 0.14, 0.16);
      this.tone(1046.5, 0.5, "sine", 0.13, 0.24);
      // airy shimmer
      this.tone(1567.98, 0.4, "triangle", 0.04, 0.24);
    },

    playBad() {
      const ctx = this.ensure();
      if (!ctx) return;
      // Muted descending minor: G4 - E4 - C4
      this.tone(392.0, 0.22, "triangle", 0.14, 0.0);
      this.tone(329.63, 0.26, "triangle", 0.13, 0.12);
      this.tone(261.63, 0.5, "triangle", 0.11, 0.26);
      // low undertone
      this.tone(130.81, 0.6, "sine", 0.06, 0.12);
    },

    playAwful() {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;

      // Distortion node
      const dist = ctx.createWaveShaper();
      const curve = new Float32Array(2048);
      for (let i = 0; i < 2048; i++) {
        const x = (i * 2) / 2048 - 1;
        curve[i] = ((Math.PI + 120) * x) / (Math.PI + 120 * Math.abs(x));
      }
      dist.curve = curve;
      dist.oversample = "4x";

      // Highpass to tame bass mud
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 120;

      const master = ctx.createGain();
      master.gain.value = 0.6;

      dist.connect(hp);
      hp.connect(master);
      master.connect(ctx.destination);

      // Dissonant cluster of sawtooth oscillators
      const cluster = [185, 196, 277, 294, 370];
      cluster.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(
          freq * (i % 2 === 0 ? 0.55 : 1.9),
          now + 1.1
        );
        g.gain.setValueAtTime(0, now);
        g.gain.linearRampToValueAtTime(0.09, now + 0.03);
        g.gain.setValueAtTime(0.09, now + 0.7);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.25);
        osc.connect(g);
        g.connect(dist);
        osc.start(now);
        osc.stop(now + 1.3);
      });

      // Noise burst through resonant bandpass
      const bufLen = Math.floor(ctx.sampleRate * 1.1);
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufLen);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;

      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(2200, now);
      bp.frequency.exponentialRampToValueAtTime(900, now + 1.0);
      bp.Q.value = 6;

      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.35, now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);

      noise.connect(bp);
      bp.connect(ng);
      ng.connect(dist);
      noise.start(now);

      // Low rumble
      const rumble = ctx.createOscillator();
      const rg = ctx.createGain();
      rumble.type = "sine";
      rumble.frequency.setValueAtTime(48, now);
      rumble.frequency.exponentialRampToValueAtTime(28, now + 1.1);
      rg.gain.setValueAtTime(0.25, now);
      rg.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
      rumble.connect(rg);
      rg.connect(ctx.destination);
      rumble.start(now);
      rumble.stop(now + 1.3);
    },

    playRating(rating) {
      if (rating === "good") this.playGood();
      else if (rating === "bad") this.playBad();
      else if (rating === "awful") this.playAwful();
    },
  };

  /* ------------------------------------------------------------------ */
  /* TOAST                                                              */
  /* ------------------------------------------------------------------ */
  let toastTimer = null;
  function showToast(msg, isError) {
    clearTimeout(toastTimer);
    el.toast.textContent = msg;
    el.toast.classList.toggle("error", !!isError);
    el.toast.hidden = false;
    // force reflow
    void el.toast.offsetWidth;
    el.toast.classList.add("show");
    toastTimer = setTimeout(() => {
      el.toast.classList.remove("show");
      setTimeout(() => {
        el.toast.hidden = true;
      }, 260);
    }, 2800);
  }

  /* ------------------------------------------------------------------ */
  /* AUTH                                                               */
  /* ------------------------------------------------------------------ */
  function setLoginMode(mode) {
    state.loginMode = mode;
    const isSignup = mode === "signup";
    el.loginSubmit.querySelector(".btn-label").textContent = isSignup ? "ثبت‌نام" : "ورود";
    el.loginToggle.textContent = isSignup ? "ورود" : "ثبت‌نام";
    el.loginPassword.autocomplete = isSignup ? "new-password" : "current-password";
    el.loginError.textContent = "";
    el.loginError.classList.remove("visible");
  }

  function showLoginError(msg) {
    el.loginError.textContent = msg;
    el.loginError.classList.add("visible");
  }

  function setLoginBusy(busy) {
    state.busy = busy;
    el.loginSubmit.classList.toggle("loading", busy);
    el.loginSubmit.disabled = busy;
    el.loginEmail.disabled = busy;
    el.loginPassword.disabled = busy;
    el.loginToggle.disabled = busy;
  }

  async function handleLoginSubmit(e) {
    e.preventDefault();
    if (state.busy) return;

    const email = el.loginEmail.value.trim();
    const password = el.loginPassword.value;

    el.loginError.classList.remove("visible");

    if (!email || !email.includes("@")) {
      showLoginError("ایمیل نامعتبر است.");
      return;
    }
    if (!password || password.length < 6) {
      showLoginError("رمز عبور باید حداقل ۶ کاراکتر باشد.");
      return;
    }

    setLoginBusy(true);

    try {
      if (state.loginMode === "signup") {
        const { data, error } = await sb.auth.signUp({ email, password });
        if (error) throw error;
        if (data.user && !data.session) {
          showLoginError("ایمیل تأییدیه ارسال شد. پس از تأیید، وارد شوید.");
          setLoginMode("signin");
          return;
        }
        // Session auto-set
      } else {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
      // onAuthStateChange will handle UI transition
    } catch (err) {
      const msg = translateAuthError(err);
      showLoginError(msg);
    } finally {
      setLoginBusy(false);
    }
  }

  function translateAuthError(err) {
    const m = (err && err.message) || "";
    if (/Invalid login credentials/i.test(m)) return "ایمیل یا رمز عبور اشتباه است.";
    if (/Email not confirmed/i.test(m)) return "ایمیل خود را تأیید کنید.";
    if (/already registered/i.test(m)) return "این ایمیل قبلاً ثبت شده است.";
    if (/Password should be/i.test(m)) return "رمز عبور کوتاه است.";
    if (/Unable to validate email/i.test(m)) return "ایمیل نامعتبر است.";
    if (/network/i.test(m)) return "خطای شبکه.";
    return m || "خطایی رخ داد.";
  }

  async function handleLogout() {
    try {
      await sb.auth.signOut();
    } catch (_) {
      /* ignore */
    }
  }

  function showLoginScreen() {
    el.app.classList.add("hidden");
    el.app.setAttribute("aria-hidden", "true");
    el.loginScreen.classList.remove("hidden");
    el.loginScreen.setAttribute("aria-hidden", "false");
    setTimeout(() => el.loginEmail.focus(), 120);
  }

  function showAppScreen() {
    el.loginScreen.classList.add("hidden");
    el.loginScreen.setAttribute("aria-hidden", "true");
    el.app.classList.remove("hidden");
    el.app.setAttribute("aria-hidden", "false");
  }

  /* ------------------------------------------------------------------ */
  /* DATA                                                               */
  /* ------------------------------------------------------------------ */
  async function loadItems() {
    el.loadingState.hidden = false;
    el.emptyState.hidden = true;

    const { data, error } = await sb
      .from(TABLE)
      .select("*")
      .order("created_at", { ascending: false });

    el.loadingState.hidden = true;

    if (error) {
      console.error(error);
      showToast("خطا در بارگذاری", true);
      state.items = [];
    } else {
      state.items = data || [];
    }
    applyFilter();
  }

  async function createItem(payload) {
    const { data: userResp } = await sb.auth.getUser();
    const uid = userResp && userResp.user ? userResp.user.id : null;
    if (!uid) throw new Error("auth");

    const { data, error } = await sb
      .from(TABLE)
      .insert({ ...payload, user_id: uid })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async function updateItem(id, payload) {
    const { data, error } = await sb
      .from(TABLE)
      .update(payload)
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async function deleteItem(id) {
    const { error } = await sb.from(TABLE).delete().eq("id", id);
    if (error) throw error;
  }

  /* ------------------------------------------------------------------ */
  /* SEARCH & FILTER                                                    */
  /* ------------------------------------------------------------------ */
  function matchItem(item, q) {
    if (!q) return true;
    const needle = normalize(q);
    if (!needle) return true;

    const ratingMeta = RATINGS[item.rating];
    const haystack = [
      item.title,
      item.platform,
      item.seller,
      ratingMeta ? ratingMeta.label : "",
      item.rating,
      ratingMeta ? ratingMeta.emoji : "",
    ]
      .map(normalize)
      .join(" | ");

    return haystack.includes(needle);
  }

  function applyFilter() {
    const q = state.query.trim();
    state.filtered = q ? state.items.filter((it) => matchItem(it, q)) : state.items.slice();
    renderTable();
  }

  /* ------------------------------------------------------------------ */
  /* RENDER                                                             */
  /* ------------------------------------------------------------------ */
  function renderTable() {
    const q = state.query.trim();
    const rows = state.filtered;

    if (!rows.length) {
      el.tbody.innerHTML = "";
      el.emptyState.hidden = false;
      return;
    }

    el.emptyState.hidden = true;

    const html = rows
      .map((item, idx) => {
        const meta = RATINGS[item.rating] || RATINGS.good;
        const title = q ? highlightMatch(item.title, q) : escapeHtml(item.title);
        const platform = q ? highlightMatch(item.platform, q) : escapeHtml(item.platform);
        const seller = q ? highlightMatch(item.seller, q) : escapeHtml(item.seller);
        const date = toJalali(item.created_at);

        return `<tr class="row-${meta.cls}" data-id="${item.id}" style="animation-delay:${Math.min(
          idx * 18,
          300
        )}ms">
          <td class="cell-title">${title}</td>
          <td class="cell-platform">${platform}</td>
          <td class="cell-seller">${seller}</td>
          <td class="cell-rating"><span class="emoji">${meta.emoji}</span></td>
          <td class="cell-date">${date}</td>
        </tr>`;
      })
      .join("");

    el.tbody.innerHTML = html;
  }

  /* ------------------------------------------------------------------ */
  /* MODAL / FORM                                                       */
  /* ------------------------------------------------------------------ */
  function setRating(rating) {
    state.selectedRating = rating;
    el.ratingGroup.querySelectorAll(".rating-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.rating === rating);
    });
  }

  function resetForm() {
    el.itemForm.reset();
    el.fTitle.classList.remove("invalid");
    el.fPlatform.classList.remove("invalid");
    el.fSeller.classList.remove("invalid");
    state.selectedRating = null;
    el.ratingGroup.querySelectorAll(".rating-btn").forEach((b) => b.classList.remove("active"));
    el.duplicateWarning.hidden = true;
    el.duplicateWarning.innerHTML = "";
  }

  function openModal(item) {
    resetForm();
    state.editingId = item ? item.id : null;
    el.modalTitle.textContent = item ? "ویرایش" : "افزودن";

    if (item) {
      el.fTitle.value = item.title;
      el.fPlatform.value = item.platform;
      el.fSeller.value = item.seller;
      setRating(item.rating);
    } else {
      el.fTitle.value = "";
      el.fPlatform.value = "";
      el.fSeller.value = "";
    }

    el.modal.hidden = false;
    el.modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";

    setTimeout(() => el.fTitle.focus(), 80);
    checkDuplicate();
  }

  function closeModal() {
    el.modal.hidden = true;
    el.modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    state.editingId = null;
    state.selectedRating = null;
  }

  function checkDuplicate() {
    el.duplicateWarning.hidden = true;
    el.duplicateWarning.innerHTML = "";

    const title = normalize(el.fTitle.value);
    const platform = normalize(el.fPlatform.value);
    const seller = normalize(el.fSeller.value);

    if (!title || !platform || !seller) return;

    const existing = state.items.find(
      (it) =>
        it.id !== state.editingId &&
        normalize(it.title) === title &&
        normalize(it.platform) === platform &&
        normalize(it.seller) === seller
    );

    if (existing) {
      el.duplicateWarning.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
          <line x1="12" y1="9" x2="12" y2="13"></line>
          <line x1="12" y1="17" x2="12.01" y2="17"></line>
        </svg>
        <span>این مورد قبلاً ثبت شده است.</span>
        <button type="button" data-view-duplicate="${existing.id}">مشاهده</button>
      `;
      el.duplicateWarning.hidden = false;
    }
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    if (state.busy) return;

    const title = el.fTitle.value.trim();
    const platform = el.fPlatform.value.trim();
    const seller = el.fSeller.value.trim();
    const rating = state.selectedRating;

    let invalid = false;
    el.fTitle.classList.toggle("invalid", !title);
    el.fPlatform.classList.toggle("invalid", !platform);
    el.fSeller.classList.toggle("invalid", !seller);
    if (!title || !platform || !seller) invalid = true;
    if (!rating) {
      showToast("امتیاز را انتخاب کنید", true);
      invalid = true;
    }
    if (invalid) {
      if (title && platform && seller) return;
      return;
    }

    // Prevent duplicate on create
    if (!state.editingId) {
      const dup = state.items.find(
        (it) =>
          normalize(it.title) === normalize(title) &&
          normalize(it.platform) === normalize(platform) &&
          normalize(it.seller) === normalize(seller)
      );
      if (dup) {
        showToast("قبلاً ثبت شده", true);
        return;
      }
    }

    state.busy = true;
    el.modalSubmit.disabled = true;
    el.modalSubmit.textContent = "…";

    const payload = { title, platform, seller, rating };
    const isEdit = !!state.editingId;
    const prevItem = isEdit ? state.items.find((i) => i.id === state.editingId) : null;
    const ratingChanged = !prevItem || prevItem.rating !== rating;

    try {
      if (isEdit) {
        await updateItem(state.editingId, payload);
      } else {
        await createItem(payload);
      }

      closeModal();
      await loadItems();

      if (ratingChanged) {
        playReveal(rating);
      } else {
        showToast("ذخیره شد");
      }
    } catch (err) {
      console.error(err);
      showToast("خطا در ذخیره", true);
    } finally {
      state.busy = false;
      el.modalSubmit.disabled = false;
      el.modalSubmit.textContent = "ذخیره";
    }
  }

  /* ------------------------------------------------------------------ */
  /* REVEAL                                                             */
  /* ------------------------------------------------------------------ */
  let revealTimer = null;
  function playReveal(rating) {
    const meta = RATINGS[rating];
    if (!meta) return;

    clearTimeout(revealTimer);

    el.revealEmoji.textContent = meta.emoji;
    el.reveal.dataset.rating = rating;
    el.reveal.classList.remove("active");
    void el.reveal.offsetWidth;
    el.reveal.classList.add("active");

    if (rating === "awful") {
      document.body.classList.remove("shake");
      void document.body.offsetWidth;
      document.body.classList.add("shake");
      setTimeout(() => document.body.classList.remove("shake"), 550);
    }

    Audio.playRating(rating);

    revealTimer = setTimeout(() => {
      el.reveal.classList.remove("active");
    }, 1500);
  }

  /* ------------------------------------------------------------------ */
  /* CONTEXT MENU                                                       */
  /* ------------------------------------------------------------------ */
  function showCtxMenu(x, y, item) {
    state.ctxItem = item;
    el.ctxMenu.hidden = false;

    // Measure
    const rect = el.ctxMenu.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 8;

    let left = x;
    let top = y;
    if (left + rect.width + pad > vw) left = vw - rect.width - pad;
    if (top + rect.height + pad > vh) top = vh - rect.height - pad;
    if (left < pad) left = pad;
    if (top < pad) top = pad;

    el.ctxMenu.style.left = left + "px";
    el.ctxMenu.style.top = top + "px";
  }

  function hideCtxMenu() {
    el.ctxMenu.hidden = true;
    state.ctxItem = null;
  }

  /* ------------------------------------------------------------------ */
  /* COMBOBOX                                                           */
  /* ------------------------------------------------------------------ */
  function uniqueValues(field) {
    const set = new Set();
    state.items.forEach((it) => {
      const v = (it[field] || "").trim();
      if (v) set.add(v);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "fa"));
  }

  function setupCombobox(field, input, listEl) {
    let activeIndex = -1;
    let currentOptions = [];

    function close() {
      listEl.hidden = true;
      listEl.innerHTML = "";
      activeIndex = -1;
      currentOptions = [];
    }

    function open(filtered) {
      currentOptions = filtered;
      if (!filtered.length) {
        listEl.hidden = true;
        return;
      }
      listEl.innerHTML = filtered
        .map((val, i) => {
          const v = el === undefined ? val : val;
          return `<button type="button" class="combobox-option" data-idx="${i}">${escapeHtml(v)}</button>`;
        })
        .join("");
      listEl.hidden = false;
      activeIndex = -1;
    }

    function filterList() {
      const q = normalize(input.value);
      const all = uniqueValues(field);
      let filtered;
      if (!q) {
        filtered = all.slice(0, 12);
      } else {
        filtered = all.filter((v) => normalize(v).includes(q)).slice(0, 12);
        // exclude exact match
        filtered = filtered.filter((v) => normalize(v) !== q);
      }
      open(filtered);
    }

    function selectValue(val) {
      input.value = val;
      close();
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.focus();
    }

    input.addEventListener("focus", () => {
      filterList();
    });

    input.addEventListener("input", () => {
      filterList();
    });

    input.addEventListener("blur", () => {
      // Delay to allow click
      setTimeout(close, 140);
    });

    input.addEventListener("keydown", (e) => {
      if (listEl.hidden) return;
      const options = listEl.querySelectorAll(".combobox-option");
      if (!options.length) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        activeIndex = (activeIndex + 1) % options.length;
        options.forEach((o, i) => o.classList.toggle("active", i === activeIndex));
        options[activeIndex].scrollIntoView({ block: "nearest" });
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        activeIndex = activeIndex <= 0 ? options.length - 1 : activeIndex - 1;
        options.forEach((o, i) => o.classList.toggle("active", i === activeIndex));
        options[activeIndex].scrollIntoView({ block: "nearest" });
      } else if (e.key === "Enter") {
        if (activeIndex >= 0 && options[activeIndex]) {
          e.preventDefault();
          selectValue(options[activeIndex].textContent);
        }
      } else if (e.key === "Escape") {
        close();
      }
    });

    listEl.addEventListener("mousedown", (e) => {
      const opt = e.target.closest(".combobox-option");
      if (!opt) return;
      e.preventDefault();
      selectValue(opt.textContent);
    });
  }

  /* ------------------------------------------------------------------ */
  /* EVENT HANDLERS                                                     */
  /* ------------------------------------------------------------------ */
  function onSearchInput() {
    state.query = el.search.value;
    el.searchClear.hidden = !el.search.value;
    applyFilter();
  }

  const debouncedSearch = debounce(onSearchInput, 100);

  function onSearchClear() {
    el.search.value = "";
    el.searchClear.hidden = true;
    state.query = "";
    applyFilter();
    el.search.focus();
  }

  function onRowClick(e) {
    const tr = e.target.closest("tr[data-id]");
    if (!tr) return;
    const id = tr.dataset.id;
    const item = state.items.find((i) => i.id === id);
    if (item) openModal(item);
  }

  function onRowContextMenu(e) {
    const tr = e.target.closest("tr[data-id]");
    if (!tr) return;
    e.preventDefault();
    const id = tr.dataset.id;
    const item = state.items.find((i) => i.id === id);
    if (item) showCtxMenu(e.clientX, e.clientY, item);
  }

  let touchTimer = null;
  let touchStartPos = null;

  function onRowTouchStart(e) {
    const tr = e.target.closest("tr[data-id]");
    if (!tr) return;
    const touch = e.touches[0];
    touchStartPos = { x: touch.clientX, y: touch.clientY };
    clearTimeout(touchTimer);
    touchTimer = setTimeout(() => {
      const id = tr.dataset.id;
      const item = state.items.find((i) => i.id === id);
      if (item) {
        showCtxMenu(touch.clientX, touch.clientY, item);
        if (navigator.vibrate) navigator.vibrate(15);
      }
    }, 480);
  }

  function onRowTouchMove(e) {
    if (!touchStartPos) return;
    const touch = e.touches[0];
    const dx = touch.clientX - touchStartPos.x;
    const dy = touch.clientY - touchStartPos.y;
    if (dx * dx + dy * dy > 100) {
      clearTimeout(touchTimer);
    }
  }

  function onRowTouchEnd() {
    clearTimeout(touchTimer);
    touchStartPos = null;
  }

  function onCtxAction(e) {
    const btn = e.target.closest(".ctx-item");
    if (!btn || !state.ctxItem) return;
    const action = btn.dataset.action;
    const item = state.ctxItem;
    hideCtxMenu();

    if (action === "edit") {
      openModal(item);
    } else if (action === "delete") {
      if (confirm("حذف شود؟")) {
        (async () => {
          try {
            await deleteItem(item.id);
            await loadItems();
            showToast("حذف شد");
          } catch (err) {
            console.error(err);
            showToast("خطا در حذف", true);
          }
        })();
      }
    }
  }

  function onDuplicateView(e) {
    const btn = e.target.closest("[data-view-duplicate]");
    if (!btn) return;
    const id = btn.dataset.viewDuplicate;
    const item = state.items.find((i) => i.id === id);
    if (item) {
      closeModal();
      setTimeout(() => openModal(item), 60);
    }
  }

  function bindEvents() {
    // Login
    el.loginForm.addEventListener("submit", handleLoginSubmit);
    el.loginToggle.addEventListener("click", () => {
      setLoginMode(state.loginMode === "signin" ? "signup" : "signin");
    });

    // Header
    el.search.addEventListener("input", debouncedSearch);
    el.searchClear.addEventListener("click", onSearchClear);
    el.addBtn.addEventListener("click", () => openModal(null));
    el.logoutBtn.addEventListener("click", handleLogout);

    // Table
    el.tbody.addEventListener("click", onRowClick);
    el.tbody.addEventListener("contextmenu", onRowContextMenu);
    el.tbody.addEventListener("touchstart", onRowTouchStart, { passive: true });
    el.tbody.addEventListener("touchmove", onRowTouchMove, { passive: true });
    el.tbody.addEventListener("touchend", onRowTouchEnd);
    el.tbody.addEventListener("touchcancel", onRowTouchEnd);

    // Context menu
    el.ctxMenu.addEventListener("click", onCtxAction);
    document.addEventListener("click", (e) => {
      if (!el.ctxMenu.hidden && !el.ctxMenu.contains(e.target)) {
        hideCtxMenu();
      }
    });
    window.addEventListener("scroll", hideCtxMenu, { passive: true });
    window.addEventListener("resize", hideCtxMenu);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (!el.ctxMenu.hidden) hideCtxMenu();
        else if (!el.modal.hidden) closeModal();
      }
    });

    // Modal
    el.modal.addEventListener("click", (e) => {
      if (e.target.closest("[data-close]")) closeModal();
    });

    el.itemForm.addEventListener("submit", handleFormSubmit);
    el.ratingGroup.addEventListener("click", (e) => {
      const btn = e.target.closest(".rating-btn");
      if (!btn) return;
      setRating(btn.dataset.rating);
      // small preview sound + emoji preview
      Audio.playRating(btn.dataset.rating);
    });

    el.fTitle.addEventListener("input", checkDuplicate);
    el.fPlatform.addEventListener("input", checkDuplicate);
    el.fSeller.addEventListener("input", checkDuplicate);
    el.duplicateWarning.addEventListener("click", onDuplicateView);

    // Comboboxes
    setupCombobox("title", el.fTitle, document.querySelector('[data-field="title"] .combobox-list'));
    setupCombobox("platform", el.fPlatform, document.querySelector('[data-field="platform"] .combobox-list'));
    setupCombobox("seller", el.fSeller, document.querySelector('[data-field="seller"] .combobox-list'));

    // Global shortcut: "/" focuses search
    document.addEventListener("keydown", (e) => {
      if (e.key === "/" && !el.app.classList.contains("hidden")) {
        const tag = (e.target.tagName || "").toLowerCase();
        if (tag === "input" || tag === "textarea") return;
        e.preventDefault();
        el.search.focus();
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* AUTH STATE                                                         */
  /* ------------------------------------------------------------------ */
  function bindAuthListener() {
    sb.auth.onAuthStateChange((event, session) => {
      if (session && session.user) {
        state.user = session.user;
        showAppScreen();
        loadItems();
      } else {
        state.user = null;
        showLoginScreen();
        state.items = [];
        state.filtered = [];
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* INIT                                                               */
  /* ------------------------------------------------------------------ */
  async function init() {
    cacheDom();
    bindEvents();
    bindAuthListener();
    setLoginMode("signin");

    // Check current session
    const { data } = await sb.auth.getSession();
    if (data && data.session && data.session.user) {
      state.user = data.session.user;
      showAppScreen();
      await loadItems();
    } else {
      showLoginScreen();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
