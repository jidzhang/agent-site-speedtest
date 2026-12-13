/* AI agent speed test — runs entirely in the visitor's browser.
 * Requests go straight from the browser to each service; nothing is reported anywhere.
 * UI text lives in assets/i18n.js (five languages).
 * Theme: follows the system setting, or the visitor's own choice. */
(function () {
  'use strict';

  const CFG = window.SPEEDTEST_CONFIG || {};
  const I18N = window.SPEEDTEST_I18N || { en: {} };
  // the shape of a run, used when config.js does not provide one
  const R = Object.assign({ latency: 30, download: 3, timeoutMs: 6000, gapMs: 1000 }, CFG.rounds);
  const COOLDOWN_MS = 120000;     // pause between two runs, so nobody can hammer the services
  const GIVE_UP_AFTER = 5;        // this many unanswered requests in a row end the checks for a service
  const SMALL_ASSET = 50 * 1024;  // files smaller than this are scored by time, not speed
  const LOCALE = { en: 'en-US', fr: 'fr-FR', de: 'de-DE', zh: 'zh-CN', ja: 'ja-JP' };
  const MEDALS = ['🥇', '🥈', '🥉'];
  const LABEL = { cold: 'thCold', lat: 'thLat', jit: 'thJit', loss: 'thLoss', dl: 'thDownload', final: 'thScore' };
  const TITLE = { cold: 'coldTitle', lat: 'latTitle', jit: 'jitTitle', loss: 'lossTitle' };

  const state = { phase: 'idle', startedAt: 0, finishedAt: 0, clock: null, cooldownUntil: 0, cooldownClock: null, targets: [] };
  let LANG = 'en';
  let T = I18N.en; // text of the active language

  // ---------- small helpers ----------
  const $ = sel => document.querySelector(sel);
  const sleep = ms => new Promise(res => setTimeout(res, ms));
  const tpl = (str, map) => String(str).replace(/\{(\w+)\}/g, (_, k) => (map[k] != null ? map[k] : ''));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function storeGet(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  function storeSet(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* ignore */ }
  }

  function bust(url) {
    return url + (url.indexOf('?') >= 0 ? '&' : '?') +
      '_st=' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function median(a) {
    if (!a.length) return null;
    const s = a.slice().sort((x, y) => x - y);
    const mid = Math.floor(s.length / 2);
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  }

  function mad(a) {
    const m = median(a);
    if (m == null) return null;
    let sum = 0;
    for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - m);
    return sum / a.length;
  }

  // ---------- number formatting (follows the language) ----------
  function num(n) { return Math.round(n).toLocaleString(LOCALE[LANG]); }
  function dec(n) {
    const comma = LANG === 'fr' || LANG === 'de';
    return n.toFixed(1).replace('.', comma ? ',' : '.');
  }

  function fmtMs(v) { return v == null ? '—' : tpl(T.fmtMs, { n: num(v) }); }
  function fmtJit(v) { return v == null ? '—' : tpl(T.fmtJit, { n: num(v) }); }
  function fmtPct(p) { return p == null ? '—' : tpl(T.fmtPct, { n: Math.round(p * 100) }); }
  function fmtDl(t) {
    if (!t || t.median == null) return '—';
    if (t.bytes != null && t.bytes >= SMALL_ASSET && t.mbps != null) {
      return t.mbps >= 1 ? dec(t.mbps) + ' ' + T.mbps : num(t.mbps * 1000) + ' ' + T.kbps;
    }
    return t.median >= 1000 ? tpl(T.fmtSec, { n: dec(t.median / 1000) }) : fmtMs(t.median);
  }

  // ---------- scoring (the exact math is published on the page) ----------
  function scoreLogLower(v, good, bad) { // lower is better: good scores 100, bad scores 0
    if (v == null) return null;
    if (v <= good) return 100;
    if (v >= bad) return 0;
    return 100 * Math.log(bad / v) / Math.log(bad / good);
  }
  function scoreLogHigher(v, bad, good) { // higher is better
    if (v == null) return null;
    if (v >= good) return 100;
    if (v <= bad) return 0;
    return 100 * Math.log(v / bad) / Math.log(good / bad);
  }
  function scoreLinearLower(v, good, bad) {
    if (v == null) return null;
    if (v <= good) return 100;
    if (v >= bad) return 0;
    return 100 * (bad - v) / (bad - good);
  }
  function scoreLoss(p) {
    if (p == null) return null;
    return p <= 0 ? 100 : Math.max(0, 100 - p * 2000); // 20 points off per percent
  }

  function computeScore(t) {
    const lat = t.lat;
    if (!lat || lat.times.length === 0) {
      t.score = null;
      t.rating = lat && lat.cold != null ? 'X' : 'F'; // X = only the first contact went through, F = nothing did
      return;
    }
    const sLat = scoreLogLower(lat.median, 50, 1000);
    const sLoss = scoreLoss(lat.lossRate);
    const sJit = scoreLinearLower(lat.jitter, 0, 100);
    let sDl = null;
    if (t.dl && t.dl.median != null) {
      sDl = (t.dl.bytes >= SMALL_ASSET && t.dl.mbps != null)
        ? scoreLogHigher(t.dl.mbps, 0.2, 20)
        : scoreLinearLower(t.dl.median, 300, 3000);
    }
    const parts = [[0.45, sLat], [0.25, sLoss], [0.15, sJit], [0.15, sDl]];
    let wsum = 0, acc = 0;
    for (const [w, s] of parts) {
      if (s != null) { wsum += w; acc += w * s; }
    }
    t.score = wsum > 0 ? Math.round(acc / wsum) : null;
    t.rating = t.score >= 85 ? 'A' : t.score >= 70 ? 'B' : t.score >= 55 ? 'C' : 'D';
  }

  // ---------- measurement ----------
  function timedFetch(url, timeoutMs) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    const t0 = performance.now();
    return fetch(url, {
      method: 'GET',
      mode: 'no-cors',
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'follow',
      signal: ctrl.signal
    }).then(() => ({ ok: true, ms: performance.now() - t0 }))
      .catch(e => ({ ok: false, ms: performance.now() - t0, aborted: e && e.name === 'AbortError' }))
      .finally(() => clearTimeout(timer));
  }

  async function measureLatency(t) {
    const times = [];
    let failures = 0;
    let streak = 0; // consecutive failures: a service that never answers is given up on early
    const deadline = Date.now() + 60000; // however bad the line, this phase never drags past a minute
    t.prog = { cell: 'cold' };
    updateRow(t);
    for (let i = 0; i <= R.latency; i++) {
      if (i > 0) {
        t.prog = { cell: 'lat', n: i, total: R.latency };
        updateRow(t);
        await sleep(R.gapMs);
      }
      const r = await timedFetch(bust(t.latencyUrl), R.timeoutMs);
      if (i === 0) {
        t.lat = { cold: r.ok ? r.ms : null, times, failures: 0, done: false };
      } else if (r.ok) {
        times.push(r.ms);
      } else {
        failures++;
      }
      streak = r.ok ? 0 : streak + 1;
      if (streak >= GIVE_UP_AFTER || Date.now() > deadline) break;
    }
    t.prog = null;
    const answered = times.length;
    t.lat = {
      cold: t.lat.cold, times, failures, done: true,
      lossRate: answered + failures > 0 ? failures / (answered + failures) : 1,
      median: median(times), jitter: mad(times)
    };
  }

  function downloadOnce(t, timeoutMs) {
    return new Promise(resolve => {
      const url = bust(t.download.url);
      const t0 = performance.now();
      const img = new Image();
      let settled = false;
      const finish = ok => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        img.onload = img.onerror = null;
        let ms = performance.now() - t0;
        try {
          // prefer the browser's own timing (up to the last byte, no decoding)
          const e = performance.getEntriesByName(url).pop();
          if (e && e.duration > 0) ms = e.duration;
        } catch (err) { /* fall back to the event time */ }
        resolve({ ok, ms });
      };
      const timer = setTimeout(() => finish(false), timeoutMs);
      img.onload = () => finish(true);
      img.onerror = () => {
        // a file that isn't an image still finished downloading: the browser timing entry proves it
        let e = null;
        try { e = performance.getEntriesByName(url).pop(); } catch (err) { /* ignore */ }
        finish(!!(e && e.duration > 0));
      };
      img.referrerPolicy = 'no-referrer';
      img.src = url;
    });
  }

  async function measureDownload(t) {
    const times = [];
    let failures = 0;
    for (let i = 0; i < R.download; i++) {
      if (i > 0) await sleep(R.gapMs);
      t.prog = { cell: 'dl', n: i + 1, total: R.download };
      updateRow(t);
      const r = await downloadOnce(t, R.timeoutMs * 2);
      if (r.ok) times.push(r.ms); else failures++;
    }
    t.prog = null;
    const med = median(times);
    t.dl = {
      median: med,
      bytes: t.download.bytes || null,
      mbps: (med != null && t.download.bytes) ? t.download.bytes * 8 / 1000 / med : null
    };
  }

  // ---------- one full run ----------
  function resetTarget(t) {
    t.status = 'testing';
    t.prog = null;
    t.lat = null;
    t.dl = null;
    t.score = null;
    t.rating = null;
    t.place = null; // places exist only once the run is over and the rows are sorted
  }

  async function runAll() {
    if (state.phase === 'testing' || Date.now() < state.cooldownUntil) return;
    state.phase = 'testing';
    state.startedAt = performance.now();
    state.finishedAt = 0;
    state.targets.forEach(resetTarget);
    setControls();
    renderAll();
    startClock();
    // the browser keeps the timing of only its last 250 requests. A run needs about 170,
    // so a second run in the same tab would find no entry for its downloads and count them as failed.
    if (performance.clearResourceTimings) performance.clearResourceTimings();

    // response time for every service at once, then downloads one by one so they don't compete
    await Promise.all(state.targets.map(async t => {
      await measureLatency(t);
      updateRow(t);
    }));
    for (const t of state.targets) {
      if (t.download && t.lat.times.length > 0) await measureDownload(t);
      computeScore(t);
      t.status = 'done';
      updateRow(t);
    }

    state.finishedAt = performance.now(); // the clock stops here, however often the buttons refresh
    state.targets.sort((a, b) => (b.score == null ? -1 : b.score) - (a.score == null ? -1 : a.score));
    state.targets.forEach((t, i) => { t.place = i + 1; });
    state.phase = 'done';
    stopClock();
    renderAll();
    setControls(); // the buttons change in the same step as the table, not one cooldown tick later
    startCooldown();
  }

  // ---------- buttons, status line, cooldown ----------
  function startClock() {
    stopClock();
    state.clock = setInterval(setControls, 500);
  }
  function stopClock() {
    if (state.clock) { clearInterval(state.clock); state.clock = null; }
  }

  function startCooldown() {
    state.cooldownUntil = Date.now() + COOLDOWN_MS;
    clearInterval(state.cooldownClock);
    state.cooldownClock = setInterval(() => {
      if (Date.now() >= state.cooldownUntil) {
        clearInterval(state.cooldownClock);
        state.cooldownClock = null;
      }
      setControls();
    }, 250);
  }

  function setControls() {
    const btn = $('#start-btn');
    const left = Math.ceil((state.cooldownUntil - Date.now()) / 1000);
    if (state.phase === 'testing') {
      btn.disabled = true;
      btn.textContent = T.testingBtn;
    } else if (left > 0) {
      btn.disabled = true;
      btn.textContent = tpl(T.cooldownBtn, { s: left });
    } else {
      btn.disabled = false;
      btn.textContent = state.phase === 'done' ? T.againBtn : T.startBtn;
    }
    const copyBtn = $('#copy-btn');
    copyBtn.hidden = state.phase !== 'done'; // the label is set with the language, never here: the cooldown tick would wipe "Copied" right away

    const hint = $('#status-hint');
    if (state.phase === 'testing') {
      hint.textContent = tpl(T.hintTesting, { s: Math.round((performance.now() - state.startedAt) / 1000) });
    } else if (state.phase === 'done') {
      hint.textContent = tpl(T.hintDone, { s: Math.round((state.finishedAt - state.startedAt) / 1000) });
    } else {
      hint.textContent = T.hintIdle;
    }
  }

  // ---------- results ----------
  // A real table: the header and the cells always share the same column widths.
  function headHtml() {
    const th = (k, labelKey, titleKey) => '<th class="th-' + k + '"' +
      (titleKey && T[titleKey] ? ' title="' + esc(T[titleKey]) + '"' : '') + '>' + esc(T[labelKey]) + '</th>';
    return '<thead><tr>' +
      '<th class="th-site">' + esc(T.thSite) + '</th>' +
      th('cold', 'thCold', 'coldTitle') +
      th('lat', 'thLat', 'latTitle') +
      th('jit', 'thJit', 'jitTitle') +
      th('loss', 'thLoss', 'lossTitle') +
      th('dl', 'thDownload', null) +
      th('final', 'thScore', null) +
      '</tr></thead>';
  }

  function rowHtml(t) {
    const td = (k, labelKey) => '<td class="m-' + k + '" data-label="' + esc(T[labelKey]) + '"><span class="value dim">—</span></td>';
    return '<tr class="row" data-id="' + esc(t.id) + '">' +
      '<td class="site"><span class="rank"></span>' +
      '<span class="names"><a class="name" href="' + esc(t.site) + '" target="_blank" rel="noopener noreferrer nofollow">' + esc(t.name) + '</a>' +
      '<span class="desc">' + esc(t.desc) + '</span></span></td>' +
      td('cold', 'thCold') + td('lat', 'thLat') + td('jit', 'thJit') + td('loss', 'thLoss') + td('dl', 'thDownload') +
      '<td class="m-final"><span class="value dim">—</span></td></tr>';
  }

  function renderAll() {
    $('#results').innerHTML =
      '<div class="results-wrap"><table class="tbl" id="tbl">' + headHtml() +
      '<tbody>' + state.targets.map(rowHtml).join('') + '</tbody></table></div>';
    state.targets.forEach(t => {
      const row = $('#tbl tbody tr[data-id="' + CSS.escape(t.id) + '"]');
      const cell = name => row.querySelector('.m-' + name + ' .value');
      t.cells = {
        cold: cell('cold'), lat: cell('lat'), jit: cell('jit'), loss: cell('loss'),
        dl: cell('dl'), final: cell('final'), rank: row.querySelector('.rank'), el: row
      };
      updateRow(t);
    });
  }

  function paint(el, text, tone) {
    el.textContent = text;
    el.className = 'value' + (tone ? ' ' + tone : ' dim');
  }

  function latencyTone(ms) { return ms == null ? null : ms < 100 ? 'good' : ms < 250 ? 'mid' : 'bad'; }
  function jitterTone(j) { return j == null ? null : j < 30 ? 'good' : j < 80 ? 'mid' : 'bad'; }
  function lossTone(p) { return p == null ? null : p <= 0 ? 'good' : p <= 0.02 ? 'mid' : 'bad'; }

  function updateRow(t) {
    const c = t.cells;
    if (!c) return;
    c.el.classList.toggle('is-idle', state.phase === 'idle');
    const lat = t.lat;   // absent until the first contact has been made
    const done = lat && lat.done;
    const p = t.prog;    // the number being measured right now

    // first load
    if (p && p.cell === 'cold') c.cold.innerHTML = '<span class="spin"></span>';
    else paint(c.cold, lat ? fmtMs(lat.cold) : '—', null);

    // response time
    if (p && p.cell === 'lat') paint(c.lat, tpl(T.count, { n: p.n, t: p.total }), null);
    else paint(c.lat, done ? fmtMs(lat.median) : '—', done ? latencyTone(lat.median) : null);

    // download
    if (p && p.cell === 'dl') paint(c.dl, tpl(T.count, { n: p.n, t: p.total }), null);
    else paint(c.dl, t.dl ? fmtDl(t.dl) : '—', null);

    // stability and failed checks are known once the checks are in
    paint(c.jit, done ? fmtJit(lat.jitter) : '—', done ? jitterTone(lat.jitter) : null);
    paint(c.loss, done ? fmtPct(lat.lossRate) : '—', done ? lossTone(lat.lossRate) : null);

    // overall
    if (t.status === 'done') {
      if (t.score == null) {
        const unstable = t.rating === 'X';
        c.final.innerHTML = '<span class="status' + (unstable ? ' warn' : '') + '">' +
          esc(unstable ? T.unstable : T.unreachable) + '</span>';
        c.rank.textContent = '';
      } else {
        c.final.innerHTML = '<span class="score">' + t.score + '</span>' +
          '<span class="badge ' + t.rating.toLowerCase() + '" title="' + esc(T.gradeLabel) + ': ' + esc(T.grades[t.rating]) + '">' + t.rating + '</span>';
        c.rank.textContent = t.place ? (MEDALS[t.place - 1] || String(t.place)) : '';
      }
    } else if (state.phase === 'testing') {
      c.final.innerHTML = '<span class="spin"></span><span class="testing">' + esc(T.testing) + '</span>';
      c.rank.textContent = '';
    } else {
      paint(c.final, '—', null);
      c.rank.textContent = '';
    }
  }

  // ---------- copy the results ----------
  // Chinese and Japanese read better without the spaces around numbers
  const compact = s => (LANG === 'zh' || LANG === 'ja') ? String(s).replace(/ /g, '') : s;
  function copySummary() {
    const lines = [tpl(T.copyHeader, { date: new Date().toLocaleString(LOCALE[LANG]) })];
    state.targets.forEach((t, i) => {
      const lat = t.lat;
      if (!lat || lat.times.length === 0) {
        lines.push(tpl(T.copyBad, { rank: i + 1, name: t.name, status: t.rating === 'X' ? T.unstable : T.unreachable }));
        return;
      }
      lines.push(tpl(T.copyLine, {
        rank: i + 1, name: t.name,
        lat: compact(fmtMs(lat.median)), jit: compact(fmtJit(lat.jitter)), loss: fmtPct(lat.lossRate),
        cold: compact(fmtMs(lat.cold)), dl: compact(fmtDl(t.dl)),
        score: t.score, grade: T.grades[t.rating]
      }));
    });
    const text = lines.join('\n');
    const done = () => flash(T.copied);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, () => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  }
  function fallbackCopy(text, done) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    if (ok) done(); else alert(T.copyFailed + '\n\n' + text);
  }
  function flash(msg) {
    const btn = $('#copy-btn');
    btn.textContent = msg;
    setTimeout(() => { btn.textContent = T.copyBtn; }, 1500);
  }

  // ---------- the "$10 tier" comparison at the bottom ----------
  function renderPlans() {
    const panel = $('#plans');
    const P = window.SPEEDTEST_PLANS && window.SPEEDTEST_PLANS[LANG];
    if (!panel || !P) { panel.hidden = true; return; }
    panel.hidden = false;
    panel.querySelector('summary').textContent = P.title;
    const sep = (LANG === 'zh' || LANG === 'ja') ? '：' : ': ';
    const row = r => '<tr>' +
      '<td class="p-name">' + esc(r.name) + '</td>' +
      '<td class="p-price">' + esc(r.price) + '</td>' +
      '<td data-label="' + esc(P.cols.pros + sep) + '">' + esc(r.pros) + '</td>' +
      '<td data-label="' + esc(P.cols.cons + sep) + '">' + esc(r.cons) + '</td>' +
      '<td data-label="' + esc(P.cols.api + sep) + '">' + esc(r.api) + '</td></tr>';
    $('#plans-body').innerHTML =
      '<div class="plans-wrap"><table class="plans"><thead><tr>' +
      ['plan', 'price', 'pros', 'cons', 'api'].map(k => '<th>' + esc(P.cols[k]) + '</th>').join('') +
      '</tr></thead><tbody>' + P.rows.map(row).join('') + '</tbody></table></div>' +
      '<p class="peak">' + esc(P.peak) + '</p>' +
      '<p class="updated">' + esc(P.updated) + '</p>';
  }

  // ---------- language ----------
  function detectLang() {
    const list = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || 'en'];
    for (const l of list) {
      const p = String(l || '').toLowerCase();
      if (p.indexOf('zh') === 0) return 'zh';
      if (I18N[p.slice(0, 2)]) return p.slice(0, 2);
    }
    return 'en';
  }

  function applyLang(code) {
    if (!I18N[code]) return;
    LANG = code;
    T = I18N[code];
    document.documentElement.lang = LOCALE[code];
    document.title = T.docTitle;
    document.querySelector('meta[name="description"]').content = T.metaDescription;
    $('#page-title').textContent = T.h1;
    $('#copy-btn').textContent = T.copyBtn;
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const text = T[el.getAttribute('data-i18n')];
      if (typeof text === 'string') el.innerHTML = text;
    });
    $('#faq-list').innerHTML = T.faq.map(qa =>
      '<details class="qa"><summary>' + esc(qa.q) + '</summary><p>' + esc(qa.a) + '</p></details>').join('');
    renderPlans();
    $('#lang-select').value = code;
    $('#lang-select').setAttribute('aria-label', T.langLabel);
    const seg = $('#theme-seg');
    seg.setAttribute('aria-label', T.themeLabel);
    seg.querySelector('[data-value="auto"]').title = T.themeAuto;
    seg.querySelector('[data-value="light"]').title = T.themeLight;
    seg.querySelector('[data-value="dark"]').title = T.themeDark;
    syncThemeLabels();
    setControls();
    renderAll();
  }

  // ---------- theme ----------
  function currentTheme() {
    const saved = storeGet('st_theme');
    return saved === 'light' || saved === 'dark' ? saved : 'auto';
  }
  function syncThemeLabels() {
    const mode = currentTheme();
    document.querySelectorAll('#theme-seg button').forEach(b =>
      b.setAttribute('aria-checked', String(b.getAttribute('data-value') === mode)));
  }
  function applyTheme(mode) {
    if (mode === 'light' || mode === 'dark') {
      storeSet('st_theme', mode);
      document.documentElement.setAttribute('data-theme', mode);
    } else {
      storeSet('st_theme', 'auto');
      document.documentElement.removeAttribute('data-theme');
    }
    syncThemeLabels();
    syncThemeColor();
  }
  function syncThemeColor() {
    const fixed = document.documentElement.getAttribute('data-theme');
    const dark = fixed ? fixed === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = dark ? '#0F1012' : '#F6F5F1';
  }

  // ---------- start ----------
  function init() {
    const https = u => String(u || '').replace(/^http:\/\//i, 'https://');
    state.targets = (CFG.targets || []).map(raw => ({
      id: raw.id,
      name: raw.name,
      desc: raw.desc || '',
      site: https(raw.site),
      latencyUrl: https(raw.latencyUrl),
      download: (raw.download && raw.download.url)
        ? { url: https(raw.download.url), bytes: raw.download.bytes || null }
        : null,
      status: 'idle', prog: null, lat: null, dl: null, score: null, rating: null, place: null, cells: null
    }));

    $('#start-btn').addEventListener('click', runAll);
    $('#copy-btn').addEventListener('click', copySummary);
    $('#lang-select').addEventListener('change', e => {
      storeSet('st_lang', e.target.value);
      applyLang(e.target.value);
    });
    $('#theme-seg').addEventListener('click', e => {
      const btn = e.target.closest('button[data-value]');
      if (btn) applyTheme(btn.getAttribute('data-value'));
    });
    // older Safari lacks addEventListener on matchMedia — fall back to addListener
    const darkMQ = window.matchMedia('(prefers-color-scheme: dark)');
    if (typeof darkMQ.addEventListener === 'function') {
      darkMQ.addEventListener('change', syncThemeColor);
    } else if (typeof darkMQ.addListener === 'function') {
      darkMQ.addListener(syncThemeColor);
    }

    applyTheme(currentTheme());
    const saved = storeGet('st_lang');
    applyLang(saved && I18N[saved] ? saved : detectLang());
    if (window.matchMedia('(min-width: 820px)').matches) $('#how').open = true;
    document.documentElement.style.visibility = '';
  }

  // The banner must be able to speak even when the translation file itself is the broken one.
  function showFatal(message) {
    const el = $('#fatal');
    if (!el) return;
    el.style.display = 'block';
    el.textContent = (T.scriptError || 'Something went wrong: ') + message;
  }
  window.addEventListener('error', e => showFatal(e.message || 'unknown'));

  // promise rejections used to fail silently — surface them in the banner too
  window.addEventListener('unhandledrejection', e => {
    const reason = e.reason;
    showFatal(reason && reason.message ? reason.message : String(reason || 'unknown'));
  });

  init();
})();
