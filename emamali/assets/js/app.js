import { VERSES } from "./verses.js";

const SUPABASE_URL = "https://ummhohozmpwltbgeczsf.supabase.co";
const SUPABASE_KEY = "sb_publishable_WcK2pmYMMu61z0KUub5jLA_KSxGpQD6";
const TABLE = "ifb_verses";

const stage = document.getElementById("stage");
const stamp = document.getElementById("stamp");
const rail = document.getElementById("rail");
const prev = document.getElementById("prev");
const next = document.getElementById("next");

const DAY = 86400000;
const ANCHOR = Date.UTC(2026, 0, 1);
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

const pad = (n) => String(n).padStart(2, "0");
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

let verses = [];
let date = startOfDay(new Date());

function dayNumber(d) {
  return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - ANCHOR) / DAY);
}

function indexFor(d) {
  const n = verses.length;
  return ((dayNumber(d) % n) + n) % n;
}

function readHash() {
  const m = location.hash.match(/^#\/?(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : startOfDay(d);
}

async function loadVerses() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const url = `${SUPABASE_URL}/rest/v1/${TABLE}?select=id,arabic,persian&order=id.asc`;
    const res = await fetch(url, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        Accept: "application/json",
      },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(String(res.status));
    const rows = await res.json();
    const clean = (Array.isArray(rows) ? rows : [])
      .filter((r) => r && r.arabic && r.persian)
      .map((r) => ({ id: r.id, arabic: String(r.arabic), persian: String(r.persian) }));
    if (clean.length) return clean;
  } catch {
    /* offline or table not created yet */
  } finally {
    clearTimeout(timer);
  }
  return VERSES;
}

function buildRail() {
  rail.replaceChildren();
  verses.forEach((_, i) => {
    const tick = document.createElement("button");
    tick.type = "button";
    tick.className = "tick";
    tick.dataset.i = String(i);
    tick.setAttribute("aria-label", String(i + 1));
    tick.addEventListener("click", () => {
      const n = verses.length;
      let delta = i - indexFor(date);
      if (delta > n / 2) delta -= n;
      if (delta < -n / 2) delta += n;
      go(addDays(date, delta));
    });
    rail.append(tick);
  });
}

function addDays(d, n) {
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  return startOfDay(next);
}

function fit() {
  const verse = stage.querySelector(".verse");
  if (!verse) return;
  const gloss = stage.querySelector(".gloss");
  const gap = 40;
  const avail = stage.clientHeight - (gloss ? gloss.getBoundingClientRect().height : 0) - gap;
  if (avail < 40) return;
  let low = 16;
  let high = Math.max(20, Math.min(112, Math.round(avail / 2)));
  let best = low;
  verse.style.fontSize = `${low}px`;
  while (low <= high) {
    const mid = (low + high) >> 1;
    verse.style.fontSize = `${mid}px`;
    if (verse.scrollHeight <= avail) {
      best = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  verse.style.fontSize = `${best}px`;
}

function paint({ burst = true } = {}) {
  const verse = verses[indexFor(date)];
  if (!verse) return;

  const stack = document.createElement("div");
  stack.className = "stack";

  const h = document.createElement("h1");
  h.className = "verse";
  h.dir = "rtl";
  h.lang = "ar";
  h.dataset.text = verse.arabic;

  const words = verse.arabic.split(/\s+/).filter(Boolean);
  words.forEach((w, i) => {
    const span = document.createElement("span");
    span.className = "word";
    span.dataset.w = w;
    span.textContent = w;
    h.append(span);
    if (i < words.length - 1) h.append(" ");
  });

  const gloss = document.createElement("p");
  gloss.className = "gloss";
  gloss.dir = "rtl";
  gloss.lang = "fa";
  gloss.textContent = verse.persian;

  stack.append(h, gloss);
  stage.replaceChildren(stack);

  stamp.textContent = new Intl.DateTimeFormat("fa-IR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);

  [...rail.children].forEach((tick, i) => {
    if (i === indexFor(date)) tick.setAttribute("aria-current", "true");
    else tick.removeAttribute("aria-current");
  });

  requestAnimationFrame(() => {
    fit();
    if (!burst || reduced) return;
    stage.classList.remove("burst");
    void stage.offsetWidth;
    stage.classList.add("burst");
    setTimeout(() => stage.classList.remove("burst"), 900);
  });
}

function go(d, { push = true } = {}) {
  const target = startOfDay(d);
  if (target.getTime() === date.getTime()) return;
  date = target;
  if (push) {
    const hash = `#/${iso(date)}`;
    if (location.hash !== hash) history.pushState(null, "", hash);
  }
  paint();
}

stage.addEventListener("click", (event) => {
  const word = event.target.closest(".word");
  if (!word) return;
  const wasLit = word.dataset.lit === "1";
  stage.querySelectorAll('.word[data-lit="1"]').forEach((w) => delete w.dataset.lit);
  if (!wasLit) word.dataset.lit = "1";
});

prev.addEventListener("click", () => go(addDays(date, -1)));
next.addEventListener("click", () => go(addDays(date, 1)));

addEventListener("popstate", () => {
  const parsed = readHash();
  if (!parsed) return;
  date = parsed;
  paint();
});

addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === "ArrowRight") go(addDays(date, -1));
  if (event.key === "ArrowLeft") go(addDays(date, 1));
});

let touchX = null;
stage.addEventListener(
  "touchstart",
  (event) => {
    touchX = event.touches[0]?.clientX ?? null;
  },
  { passive: true },
);
stage.addEventListener(
  "touchend",
  (event) => {
    if (touchX === null) return;
    const dx = (event.changedTouches[0]?.clientX ?? touchX) - touchX;
    touchX = null;
    if (Math.abs(dx) < 60) return;
    go(addDays(date, dx > 0 ? -1 : 1));
  },
  { passive: true },
);

let resizeFrame = 0;
addEventListener("resize", () => {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(() => {
    sizeCanvas();
    fit();
  });
});

addEventListener("pointermove", (event) => {
  document.documentElement.style.setProperty("--mx", `${event.clientX}px`);
  document.documentElement.style.setProperty("--my", `${event.clientY}px`);
});

/* ---------- dust ---------- */

const canvas = document.getElementById("dust");
const ctx = canvas.getContext("2d");
let dots = [];
let pointer = { x: 0, y: 0 };

function sizeCanvas() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const count = Math.max(38, Math.min(130, Math.round((innerWidth * innerHeight) / 24000)));
  dots = Array.from({ length: count }, () => spawn());
}

function spawn() {
  return {
    x: Math.random() * innerWidth,
    y: Math.random() * innerHeight,
    r: Math.random() * 1.5 + 0.35,
    a: Math.random() * 0.35 + 0.08,
    speed: Math.random() * 0.26 + 0.05,
    drift: (Math.random() - 0.5) * 0.18,
    cyan: Math.random() > 0.35,
  };
}

function tick() {
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  ctx.globalCompositeOperation = "lighter";
  const px = (pointer.x || innerWidth / 2) - innerWidth / 2;
  const py = (pointer.y || innerHeight / 2) - innerHeight / 2;

  for (const dot of dots) {
    dot.y -= dot.speed;
    dot.x += dot.drift + px * 0.00002;
    if (dot.y < -10) {
      dot.y = innerHeight + 10;
      dot.x = Math.random() * innerWidth;
    }
    if (dot.x < -10) dot.x = innerWidth + 10;
    if (dot.x > innerWidth + 10) dot.x = -10;

    const flicker = 0.6 + Math.sin((dot.y + dot.x) * 0.01 + performance.now() * 0.0006) * 0.4;
    const color = dot.cyan ? "70, 240, 255" : "255, 45, 117";
    ctx.beginPath();
    ctx.fillStyle = `rgba(${color}, ${dot.a * flicker})`;
    ctx.arc(dot.x, dot.y + py * 0.002, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
  requestAnimationFrame(tick);
}

addEventListener("pointermove", (event) => {
  pointer = { x: event.clientX, y: event.clientY };
});

sizeCanvas();

(async () => {
  verses = await loadVerses();
  const parsed = readHash();
  date = parsed || startOfDay(new Date());
  history.replaceState(null, "", `#/${iso(date)}`);
  buildRail();
  paint({ burst: false });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  if (!reduced) requestAnimationFrame(tick);
})();
