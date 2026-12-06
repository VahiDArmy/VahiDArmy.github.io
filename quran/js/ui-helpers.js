// ابزارهای مشترک رابط کاربری
const UI = (function () {
  function populateSurahSelect(selectEl, index, selected) {
    selectEl.innerHTML = index
      .map(
        (s) =>
          `<option value="${s.number}" ${s.number === selected ? 'selected' : ''}>${s.number} - ${s.name_fa}</option>`
      )
      .join('');
  }

  function populateAyahSelect(selectEl, ayahCount, selected) {
    let html = '';
    for (let i = 1; i <= ayahCount; i++) {
      html += `<option value="${i}" ${i === selected ? 'selected' : ''}>آیه ${toPersianDigits(i)}</option>`;
    }
    selectEl.innerHTML = html;
  }

  // link (optional): a "#/…" route. When given, the toast becomes clickable.
  function toast(message, link) {
    let el = document.querySelector('.toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'toast';
      el.innerHTML = '<div class="toast__inner"></div>';
      el.querySelector('.toast__inner').addEventListener('click', () => {
        const target = el.dataset.link;
        if (!target) return;
        el.classList.remove('show');
        if (typeof Router !== 'undefined') Router.navigate(target); else location.hash = target;
      });
      document.body.appendChild(el);
    }
    const inner = el.querySelector('.toast__inner');
    inner.textContent = message;
    if (link) { el.dataset.link = link; el.classList.add('toast--link'); }
    else { delete el.dataset.link; el.classList.remove('toast--link'); }
    el.classList.add('show');
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove('show'), link ? 6000 : 2600);
  }

  function setProgressRing(ringEl, percent, labelEl) {
    const circle = ringEl.querySelector('.ring-fg');
    const r = circle.r.baseVal.value;
    const circumference = 2 * Math.PI * r;
    circle.style.strokeDasharray = `${circumference}`;
    const offset = circumference - (Math.min(percent, 100) / 100) * circumference;
    requestAnimationFrame(() => {
      circle.style.strokeDashoffset = offset;
    });
    if (labelEl) labelEl.textContent = `${toPersianDigits(percent.toFixed(2))}٪`;
  }

  function countUp(el, target, duration = 900) {
    const start = 0;
    const startTime = performance.now();
    function tick(now) {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.round(start + (target - start) * eased).toLocaleString('fa-IR');
      if (progress < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function toPersianDigits(str) {
    const fa = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
    return String(str).replace(/[0-9]/g, (d) => fa[d]);
  }

  function hashStr(s) {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h << 5) - h + s.charCodeAt(i) | 0;
    return Math.abs(h);
  }

  function tagColor(tag) {
    const hue = hashStr(tag) % 360;
    return {
      bg: `hsla(${hue},70%,50%,0.15)`,
      border: `hsla(${hue},70%,55%,0.45)`,
      color: `hsl(${hue},80%,70%)`,
      glow: `hsla(${hue},85%,60%,0.85)`,
    };
  }

  // ★ امنیت (مورد C5): اصلاح escapeHtml برای جلوگیری از شکستن Attribute
  function escapeHtml(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, m => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
    }[m]));
  }

  function tagPill(tag, { href, count, active } = {}) {
    const c = tagColor(tag);
    const style = active
      ? `background:${c.color};border-color:${c.color};color:#0B0E14;`
      : `background:${c.bg};border-color:${c.border};color:${c.color};`;
    const countHtml = count != null ? ` <span class="tag-pill__count">${toPersianDigits(count)}</span>` : '';
    
    const tagEsc = escapeHtml(tag);
    
    return `<a class="tag-pill" style="${style}" href="${href}">${tagEsc}${countHtml}</a>`;
  }

  function escapeRegExp(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function tagToRegexSource(tag) {
    const words = tag
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => escapeRegExp(w) + '[یهاءٔ]{0,2}');
    return words.join('\\s+');
  }

  function insideEntity(str, pos) {
    const amp = str.lastIndexOf('&', pos - 1);
    if (amp === -1 || pos === 0) return false;
    if (str.lastIndexOf(';', pos - 1) > amp) return false;
    return /^&#?\w*$/.test(str.slice(amp, pos)) && str.indexOf(';', pos) !== -1;
  }

  function highlightTags(escapedHtml, tags) {
    if (!tags || !tags.length) return escapedHtml;
    let matches = [];
    tags.forEach((tag) => {
      const re = new RegExp(tagToRegexSource(tag), 'g');
      let m;
      while ((m = re.exec(escapedHtml))) {
        // a tag such as "quot" must not match inside an HTML entity like &quot;
        if (insideEntity(escapedHtml, m.index)) {
          if (m[0].length === 0) re.lastIndex++;
          continue;
        }
        matches.push({ start: m.index, end: m.index + m[0].length, text: m[0], tag });
        if (m[0].length === 0) re.lastIndex++;
      }
    });
    if (!matches.length) return escapedHtml;

    matches.sort((a, b) => a.start - b.start || b.end - b.start - (a.end - a.start));
    const filtered = [];
    let lastEnd = -1;
    for (const m of matches) {
      if (m.start >= lastEnd) {
        filtered.push(m);
        lastEnd = m.end;
      }
    }

    let out = '';
    let cursor = 0;
    for (const m of filtered) {
      out += escapedHtml.slice(cursor, m.start);
      const c = tagColor(m.tag);
      out += `<a class="tag-mention" style="color:${c.color};text-shadow:0 0 6px ${c.border}" href="#/tags/${encodeURIComponent(m.tag)}">${m.text}</a>`;
      cursor = m.end;
    }
    out += escapedHtml.slice(cursor);
    return out;
  }

  // Same as highlightTags, but for markup that is already HTML (for example the
  // output of a Markdown renderer). Only text nodes are touched, so attributes
  // and existing links can never be broken by a tag that happens to match them.
  function highlightTagsInHtml(html, tags) {
    if (!tags || !tags.length || !html) return html;
    const root = document.createElement('div');
    root.innerHTML = html;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        for (let p = node.parentElement; p && p !== root; p = p.parentElement) {
          if (['A', 'CODE', 'PRE', 'BUTTON'].includes(p.tagName)) return NodeFilter.FILTER_REJECT;
        }
        return node.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      },
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const escaped = escapeHtml(node.nodeValue);
      const out = highlightTags(escaped, tags);
      if (out === escaped) continue;
      const holder = document.createElement('span');
      holder.innerHTML = out;
      node.replaceWith(...holder.childNodes);
    }
    return root.innerHTML;
  }

  // Line icons shared by the popup and the AI sheet (same stroke style as the rest of the site).
  const ICONS = {
    sparkle:   '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.7 1.8 1.8.7-1.8.7L19 20l-.7-1.8-1.8-.7 1.8-.7z"/>',
    pencil:    '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/>',
    trash:     '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/>',
    check:     '<path d="M20 6L9 17l-5-5"/>',
    retry:     '<path d="M21 12a9 9 0 11-3-6.7"/><path d="M21 4v5h-5"/>',
    close:     '<path d="M18 6L6 18M6 6l12 12"/>',
    chat:      '<path d="M21 11.5a8.4 8.4 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.4 8.4 0 01-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.4 8.4 0 013.8-.9h.5a8.5 8.5 0 018 8z"/>',
    sliders:   '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    key:       '<path d="M21 2l-2 2m-7.6 7.6a5.5 5.5 0 11-7.8 7.8 5.5 5.5 0 017.8-7.8zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>',
    eye:       '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff:    '<path d="M17.9 17.9A10.1 10.1 0 0112 20c-7 0-11-8-11-8a18.5 18.5 0 015.1-5.9M9.9 4.2A9.1 9.1 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.2 3.2M14.1 14.1a3 3 0 11-4.2-4.2M1 1l22 22"/>',
    bulb:      '<path d="M9 18h6M10 22h4M12 2a7 7 0 00-4 12.7c.6.5 1 1.2 1 2V17h6v-.3c0-.8.4-1.5 1-2A7 7 0 0012 2z"/>',
    lock:      '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/>',
    send:      '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/>',
    stop:      '<rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor"/>',
    chevron:   '<path d="M6 9l6 6 6-6"/>',
    arrowDown: '<path d="M12 5v14M5 12l7 7 7-7"/>',
    copy:      '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>',
    enter:     '<path d="M9 10l-5 5 5 5"/><path d="M20 4v7a4 4 0 01-4 4H4"/>',
  };

  function icon(name, size = 14) {
    return `<svg class="ui-ico" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  }

  return {
    icon,
    populateSurahSelect,
    populateAyahSelect,
    toast,
    setProgressRing,
    countUp,
    toPersianDigits,
    tagColor,
    tagPill,
    highlightTags,
    highlightTagsInHtml,
    escapeHtml,
  };
})();