// Headless check of the speed-test page. Starts its own browser instance with its own
// profile and never touches the browser the user is working in.
// Usage: node tools/verify.mjs [baseUrl]
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9333;
const BASE = process.argv[2] || 'http://127.0.0.1:8787/';
const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..', '.verify');
const SHOTS = join(ROOT, 'shots');
const PROFILE = join(ROOT, 'profile');
// the services under test: a dropped connection to them is a result, not a bug.
// config.js is data-only, so it can simply be evaluated here - this one parse then serves
// both the host list and the fake-network scenarios further down.
const configBox = {};
new Function('window', readFileSync(join(ROOT, '..', 'config.js'), 'utf8'))(configBox);
const CONFIG = configBox.SPEEDTEST_CONFIG;
const TARGET_HOSTS = CONFIG.targets.flatMap(t => [t.site, t.latencyUrl, t.download && t.download.url])
  .filter(Boolean).map(u => u.replace(/^https?:\/\//i, '').split('/')[0]);
const isTargetUrl = url => TARGET_HOSTS.some(host => url.includes(host));

const sleep = ms => new Promise(r => setTimeout(r, ms));
const failures = [];

function check(name, ok, detail) {
  if (!ok) failures.push(name);
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail === undefined ? '' : ' :: ' + JSON.stringify(detail)));
}

class CDP {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.listeners = [];
    ws.addEventListener('message', ev => {
      const m = JSON.parse(ev.data);
      if (m.id) {
        const p = this.pending.get(m.id);
        if (!p) return;
        this.pending.delete(m.id);
        if (m.error) p.reject(new Error(m.error.message)); else p.resolve(m.result);
      } else {
        for (const fn of this.listeners) fn(m);
      }
    });
  }
  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++this.id;
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  on(fn) { this.listeners.push(fn); }
}

async function openPage() {
  const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.addEventListener('open', res, { once: true });
    ws.addEventListener('error', rej, { once: true });
  });
  const c = new CDP(ws);
  const page = { c, id: target.id, errors: [], dialogs: [], targetErrors: [] };
  c.on(m => {
    if (m.method === 'Page.javascriptDialogOpening') {
      // a headless page has no clipboard and no focus, so the page may fall back to a dialog
      page.dialogs.push(m.params.message);
      c.send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {});
    }
    if (m.method === 'Runtime.exceptionThrown') {
      page.errors.push('exception: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
    }
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') {
      const text = m.params.entry.text + ' ' + (m.params.entry.url || '');
      if (isTargetUrl(m.params.entry.url || '')) {
        page.targetErrors.push(text); // the tool measures exactly these failures and shows them
      } else {
        page.errors.push('log: ' + text);
      }
    }
  });
  return page;
}

async function evalJs(c, expression) {
  const r = await c.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error('page error: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
  return r.result.value;
}

async function goto(c, o) {
  await c.send('Page.enable');
  await c.send('Runtime.enable');
  await c.send('Log.enable');
  await c.send('Emulation.setDeviceMetricsOverride', {    width: o.width, height: o.height, deviceScaleFactor: o.dsf || 1, mobile: !!o.mobile,
    screenWidth: o.width, screenHeight: o.height
  });
  await c.send('Emulation.setTouchEmulationEnabled', { enabled: !!o.mobile, maxTouchPoints: 5 });
  await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: o.dark ? 'dark' : 'light' }] });
  await c.send('Page.navigate', { url: BASE });
  await waitLoaded(c);
}

async function waitLoaded(c) {
  for (let i = 0; i < 60; i++) {
    if (await evalJs(c, "document.readyState === 'complete' && !!document.querySelector('.row')")) return;
    await sleep(250);
  }
  throw new Error('page did not load');
}

async function shot(c, name, fullPage) {
  const params = { format: 'png' };
  if (fullPage) {
    const height = await evalJs(c, 'Math.ceil(Math.max(document.documentElement.scrollHeight, document.body.scrollHeight))');
    params.captureBeyondViewport = true;
    params.clip = { x: 0, y: 0, width: await evalJs(c, 'window.innerWidth'), height, scale: 1 };
  }
  const r = await c.send('Page.captureScreenshot', params);
  writeFileSync(join(SHOTS, name + '.png'), Buffer.from(r.data, 'base64'));
}

const snapshot = c => evalJs(c, `JSON.stringify({
  vw: window.innerWidth,
  docW: document.documentElement.scrollWidth,
  wide: [...document.querySelectorAll('body *')].filter(e => {
    const r = e.getBoundingClientRect();
    return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1);
  }).map(e => (e.className || e.tagName) + ':' + Math.round(e.getBoundingClientRect().right)).slice(0, 8),
  rows: [...document.querySelectorAll('.row')].map(r => r.innerText.replace(/\\s+/g, ' ').trim()),
  h1: document.getElementById('page-title').textContent,
  lang: document.documentElement.lang,
  theme: document.documentElement.getAttribute('data-theme'),
  bg: getComputedStyle(document.body).backgroundColor,
  btn: document.getElementById('start-btn').textContent,
  btnDisabled: document.getElementById('start-btn').disabled,
  hint: document.getElementById('status-hint').textContent,
  howOpen: document.getElementById('how').open,
  fatal: document.getElementById('fatal').style.display
})`).then(JSON.parse);

function checkLayout(name, s) {
  check(name + ' no horizontal overflow', s.docW <= s.vw && s.wide.length === 0, { vw: s.vw, docW: s.docW, wide: s.wide });
}

// Independent implementation of the formula the page publishes, used to re-check the shown scores.
function publishedScore(lat, jit, lossPct, dlMs) {
  const sLat = lat <= 50 ? 100 : lat >= 1000 ? 0 : 100 * Math.log(1000 / lat) / Math.log(1000 / 50);
  const sLoss = Math.max(0, 100 - lossPct * 20);
  const sJit = jit <= 0 ? 100 : jit >= 100 ? 0 : 100 - jit;
  const sDl = dlMs == null ? null : dlMs <= 300 ? 100 : dlMs >= 3000 ? 0 : 100 * (3000 - dlMs) / 2700;
  const parts = [[0.45, sLat], [0.25, sLoss], [0.15, sJit], [0.15, sDl]].filter(([, s]) => s != null);
  const weight = parts.reduce((sum, [w]) => sum + w, 0);
  return Math.round(parts.reduce((sum, [w, s]) => sum + w * s, 0) / weight);
}

const toMs = text => {
  const m = /([\d.,]+)\s*(ms|s)\b/.exec(text);
  if (!m) return null;
  const n = parseFloat(m[1].replace(/,/g, ''));
  return m[2] === 's' ? n * 1000 : n;
};

async function checkScores(c) {
  check('formula check: a perfect line scores 100, a terrible one 0, and a faster line always scores higher',
    publishedScore(50, 0, 0, 300) === 100 && publishedScore(1000, 100, 100, 3000) === 0 &&
    publishedScore(76, 11, 0, 67) === 92 && publishedScore(279, 13, 0, 255) === 72 &&
    publishedScore(100, 10, 0, 100) > publishedScore(300, 10, 0, 100));
  const rows = JSON.parse(await evalJs(c, `JSON.stringify([...document.querySelectorAll('.row')].map(r => ({
    name: r.querySelector('.name').textContent,
    cold: r.querySelector('.m-cold .value').textContent,
    lat: r.querySelector('.m-lat .value').textContent,
    jit: r.querySelector('.m-jit .value').textContent,
    loss: r.querySelector('.m-loss .value').textContent,
    dl: r.querySelector('.m-dl .value').textContent,
    score: (r.querySelector('.score') || {}).textContent || null,
    status: (r.querySelector('.status') || {}).textContent || null
  })))`));
  console.log('score re-check:', JSON.stringify(rows));
  const scores = [];
  for (const r of rows) {
    if (r.score == null) {
      // a service that could not be measured shows a status instead of a score
      check('no-score row shows a status for ' + r.name, !!r.status, { status: r.status });
      scores.push(-1);
      continue;
    }
    const expected = publishedScore(toMs(r.lat), toMs(r.jit), parseFloat(r.loss), toMs(r.dl));
    scores.push(Number(r.score));
    // tolerance 3: the page scores with the exact loss rate, the re-check with the
    // rounded percentage — that display rounding alone can shift the result ~2.5 points
    check('shown score matches the published formula for ' + r.name, Math.abs(Number(r.score) - expected) <= 3, { shown: r.score, expected });
  }
  check('services are listed from best to worst', scores.every((v, i) => i === 0 || scores[i - 1] >= v), scores);
}

async function checkStartDisabled(c) {
  check('start button disabled while testing', await evalJs(c, "document.getElementById('start-btn').disabled") === true);
}

async function runTest(c) {
  await evalJs(c, "document.querySelector('#start-btn').click()");
  await checkStartDisabled(c);
}

// a run on a very bad line can take about four minutes (a minute of checks, then downloads that keep timing out)
async function waitDone(c, limitMs = 300000) {
  const t0 = Date.now();
  while (Date.now() - t0 < limitMs) {
    if (await evalJs(c, "!document.getElementById('copy-btn').hidden")) return true;
    await sleep(500);
  }
  return false;
}

// Watches one run from its start to the end and tells whether it stayed fair:
// places are final only when the whole run is over, so no medal may show before the copy button appears.
// Both facts are read in one step, so that the moment the run ends cannot be split between two readings.
async function watchRun(c, limitMs = 300000) {
  const t0 = Date.now();
  while (Date.now() - t0 < limitMs) {
    const s = JSON.parse(await evalJs(c,
      "JSON.stringify({ done: !document.getElementById('copy-btn').hidden, medals: document.querySelectorAll('.rank:not(:empty)').length })"));
    if (s.done || s.medals > 0) return { done: s.done, fair: !s.medals || s.done };
    await sleep(250);
  }
  return { done: false, fair: true }; // still running; "test finishes" reports that as a failure
}

async function main() {
  rmSync(PROFILE, { recursive: true, force: true });
  mkdirSync(SHOTS, { recursive: true });
  let browser = null;
  try {
    browser = spawn(EDGE, [
      '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
      '--lang=en-US',
      `--user-data-dir=${PROFILE}`, `--remote-debugging-port=${PORT}`, '--window-size=1280,900', 'about:blank'
    ], { stdio: 'ignore' });
    browser.on('error', e => { console.error('could not start the browser', e); process.exit(1); });
    let version = null;
    for (let i = 0; i < 60 && !version; i++) {
      try { version = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); } catch { await sleep(500); }
    }
    // thrown inside the try, so the finally below still closes the browser instead of leaving it on port 9333
    if (!version) throw new Error('browser did not start');
    console.log('browser:', version.Browser);

    // 1. desktop, English, light: full run and cooldown
    let page = await openPage();
    await goto(page.c, { width: 1280, height: 900, locale: 'en-US' });
    let s = await snapshot(page.c);
    check('desktop English is the default', s.lang === 'en-US' && /^Which AI agent platform/.test(s.h1), s.h1);
    check('desktop opens the explanation by default', s.howOpen === true);
    checkLayout('desktop', s);
    // fails on a server that does not ship assets/plans.js
    check('the plan comparison is on the page', await evalJs(page.c,
      "!!window.SPEEDTEST_PLANS && !document.getElementById('plans').hidden && document.querySelectorAll('table.plans tbody tr').length === 5"));
    await evalJs(page.c, "[...document.querySelectorAll('.panel > summary')][1].click(), document.querySelector('.math > summary').click()");
    await shot(page.c, 'd1-en-light-initial', true);
    await runTest(page.c);
    await sleep(5000);
    await shot(page.c, 'd1-en-light-running');
    s = await snapshot(page.c);
    console.log('while running:', JSON.stringify(s.rows));
    const run = await watchRun(page.c);
    check('no medal before the run is over', run.fair);
    check('test finishes', run.done);
    s = await snapshot(page.c);
    console.log('desktop result:', JSON.stringify(s.rows));
    console.log('desktop hint:', s.hint);
    await sleep(3500);
    check('elapsed time stops when the test is done', (await snapshot(page.c)).hint === s.hint, { before: s.hint });
    check('every service got an overall result', s.rows.length === 5 && s.rows.every(r => /\d+\s*[ABCD](\s|$)|connect|unstable/i.test(r)), s.rows);
    await checkScores(page.c);
    checkLayout('desktop after the test', s);
    await shot(page.c, 'd1-en-light-done', true);
    const cd1 = await snapshot(page.c);
    const secondsLeft = Number((/\d+/.exec(cd1.btn) || [])[0]);
    check('cooldown starts at about 120 s', cd1.btnDisabled === true && secondsLeft >= 110 && secondsLeft <= 120, cd1.btn);
    await sleep(3000);
    const cd2 = await snapshot(page.c);
    check('cooldown counts down', cd2.btn !== cd1.btn, { before: cd1.btn, after: cd2.btn });
    // a headless page has no clipboard of its own: take the text here, so the confirmation can be seen
    await evalJs(page.c, "window.__copied = ''; navigator.clipboard.writeText = t => { window.__copied = t; return Promise.resolve(); };");
    await evalJs(page.c, "document.getElementById('copy-btn').click()");
    const copiedText = await evalJs(page.c, "window.__copied");
    check('copy puts every service into the text', await evalJs(page.c, "document.getElementById('copy-btn').textContent") === 'Copied' &&
      ['OpenCode', 'CommandCode', 'OpenDesign', 'OpenKodo', 'ClinePass'].every(n => copiedText.includes(n)), { copiedText });
    await sleep(500);
    check('the "Copied" confirmation stays visible', (await evalJs(page.c, "document.getElementById('copy-btn').textContent")) === 'Copied');
    // when the clipboard refuses, the text is shown so it can be copied by hand
    await evalJs(page.c, "navigator.clipboard.writeText = () => Promise.reject(new Error('refused')); document.execCommand = () => false;");
    await evalJs(page.c, "document.getElementById('copy-btn').click()");
    check('a refused clipboard still gets the text shown', page.dialogs.some(d => d.includes('OpenCode')), { dialogs: page.dialogs.length });
    let left = process.env.FAST ? 0 : 150;
    while (left-- > 0 && (await snapshot(page.c)).btnDisabled) await sleep(1000);
    const cd3 = await snapshot(page.c);
    check(process.env.FAST ? 'cooldown still active (fast mode skips the wait)' : 'button works again after the cooldown',
      process.env.FAST ? cd3.btnDisabled === true : cd3.btnDisabled === false && cd3.btn === 'Test again', cd3.btn);

    // 1b. a second run in the same tab. The browser keeps the timing of only its last 250 requests and
    //     one run needs about 170, so every run has to begin by emptying that list - read at the click itself,
    //     before any request of the new run could have added an entry
    if (process.env.FAST) { // fast mode does not wait out the cooldown
      await evalJs(page.c, "(() => { const now = Date.now; Date.now = () => now() + 121000; })()");
      for (let i = 0; i < 20 && await evalJs(page.c, "document.getElementById('start-btn').disabled"); i++) await sleep(500);
    }
    const timingCounts = JSON.parse(await evalJs(page.c, "(() => { const n = () => performance.getEntriesByType('resource').length; const before = n();" +
      "document.getElementById('start-btn').click(); return JSON.stringify([before, n()]); })()"));
    check('a run begins by emptying the browser timing list', timingCounts[1] < timingCounts[0], timingCounts);
    await checkStartDisabled(page.c);
    check('test finishes a second time in the same tab', await waitDone(page.c));
    const entriesAfter = await evalJs(page.c, "performance.getEntriesByType('resource').length");
    check('the timing list is not full after a second run', entriesAfter < 250, entriesAfter);
    check('no page errors on desktop', page.errors.length === 0, page.errors);
    await fetch(`http://127.0.0.1:${PORT}/json/close/${page.id}`);

    // 2. phone, Chinese, light: full run
    page = await openPage();
    await goto(page.c, { width: 390, height: 844, dsf: 2, mobile: true });
    await evalJs(page.c, "const sel = document.getElementById('lang-select'); sel.value = 'zh'; sel.dispatchEvent(new Event('change'))");
    s = await snapshot(page.c);
    check('phone shows Chinese', s.lang === 'zh-CN' && /在你的网络上/.test(s.h1), s.h1);
    check('phone keeps the explanation closed', s.howOpen === false);
    checkLayout('phone', s);
    await shot(page.c, 'm1-zh-light-top');
    await runTest(page.c);
    await sleep(6000);
    await shot(page.c, 'm2-zh-light-running');
    check('test finishes on the phone', await waitDone(page.c));
    s = await snapshot(page.c);
    console.log('phone result:', JSON.stringify(s.rows));
    check('every service got a result on the phone', s.rows.length === 5 && s.rows.every(r => /\d+\s*[ABCD](\s|$)|连接|稳定/.test(r)), s.rows);
    checkLayout('phone after the test', s);
    await shot(page.c, 'm3-zh-light-done-top');
    await shot(page.c, 'm4-zh-light-done-full', true);
    await evalJs(page.c, "[...document.querySelectorAll('.panel > summary')].forEach(e => e.click()), document.querySelector('.qa > summary').click(), document.querySelector('.math > summary').click()");
    checkLayout('phone with everything expanded', await snapshot(page.c));
    await shot(page.c, 'm5-zh-light-expanded-full', true);
    check('no page errors on the phone', page.errors.length === 0, page.errors);
    await fetch(`http://127.0.0.1:${PORT}/json/close/${page.id}`);

    // 3. phone, Japanese, dark; then the narrowest common width
    page = await openPage();
    await goto(page.c, { width: 390, height: 844, dsf: 2, mobile: true });
    await evalJs(page.c, "const sel = document.getElementById('lang-select'); sel.value = 'ja'; sel.dispatchEvent(new Event('change')); document.querySelector('#theme-seg [data-value=dark]').click()");
    s = await snapshot(page.c);
    check('phone shows Japanese in dark', s.lang === 'ja-JP' && s.theme === 'dark' && s.bg === 'rgb(15, 16, 18)', { lang: s.lang, theme: s.theme, bg: s.bg });
    checkLayout('phone dark', s);
    await shot(page.c, 'm6-ja-dark-top');
    await evalJs(page.c, "[...document.querySelectorAll('.panel > summary')].forEach(e => e.click()), document.querySelector('.qa > summary').click(), document.querySelector('.math > summary').click()");
    await shot(page.c, 'm7-ja-dark-expanded-full', true);
    await page.c.send('Emulation.setDeviceMetricsOverride', { width: 320, height: 640, deviceScaleFactor: 2, mobile: true, screenWidth: 320, screenHeight: 640 });
    await sleep(300);
    checkLayout('320 px wide phone', await snapshot(page.c));
    await shot(page.c, 'm8-ja-dark-320-full', true);
    check('no page errors in Japanese', page.errors.length === 0, page.errors);
    await fetch(`http://127.0.0.1:${PORT}/json/close/${page.id}`);

    // 4. desktop, German and French, dark and light
    page = await openPage();
    await goto(page.c, { width: 1280, height: 900 });
    await evalJs(page.c, "const sel = document.getElementById('lang-select'); sel.value = 'de'; sel.dispatchEvent(new Event('change')); document.querySelector('#theme-seg [data-value=dark]').click(); [...document.querySelectorAll('.panel > summary')].forEach(e => e.click()); document.querySelector('.qa > summary').click(); document.querySelector('.math > summary').click()");
    s = await snapshot(page.c);
    check('desktop German dark', s.lang === 'de-DE' && /Welche KI-Agenten-Plattform/.test(s.h1) && s.bg === 'rgb(15, 16, 18)', s.h1);
    checkLayout('desktop German', s);
    await shot(page.c, 'd2-de-dark-full', true);
    await evalJs(page.c, "document.getElementById('lang-select').value = 'fr'; document.getElementById('lang-select').dispatchEvent(new Event('change')); document.querySelector('#theme-seg [data-value=light]').click()");
    s = await snapshot(page.c);
    check('desktop French light', s.lang === 'fr-FR' && /Quelle plateforme d’agents IA/.test(s.h1) && s.bg === 'rgb(246, 245, 241)', s.h1);
    checkLayout('desktop French', s);
    await shot(page.c, 'd3-fr-light-full', true);
    // saved choices survive a reload
    await page.c.send('Page.reload');
    await sleep(2500);
    s = await snapshot(page.c);
    check('language and theme survive a reload', s.lang === 'fr-FR' && s.theme === 'light', { lang: s.lang, theme: s.theme });
    check('no page errors in German and French', page.errors.length === 0, page.errors);
    await fetch(`http://127.0.0.1:${PORT}/json/close/${page.id}`);

    // 5. the language follows the browser setting: present the page with a few browser languages
    for (const [browserLanguages, expected, name] of [
      [['de-DE', 'de'], 'de-DE', 'German'],
      [['zh-TW'], 'zh-CN', 'Traditional Chinese'],
      [['pt-BR', 'pt'], 'en-US', 'Portuguese, which has no translation']
    ]) {
      page = await openPage();
      await page.c.send('Page.enable');
      await page.c.send('Page.addScriptToEvaluateOnNewDocument', {
        source: "Object.defineProperty(navigator, 'languages', { get: () => " + JSON.stringify(browserLanguages) + " });" +
          "Object.defineProperty(navigator, 'language', { get: () => " + JSON.stringify(browserLanguages[0]) + " });"
      });
      await goto(page.c, { width: 1280, height: 900 });
      await evalJs(page.c, "localStorage.removeItem('st_lang')"); // a language chosen earlier must not win
      await page.c.send('Page.navigate', { url: BASE });
      await waitLoaded(page.c);
      s = await snapshot(page.c);
      check('browser set to ' + name + ' gets ' + expected, s.lang === expected, { lang: s.lang, h1: s.h1 });
      check('no page errors with ' + name, page.errors.length === 0, page.errors);
      await fetch(`http://127.0.0.1:${PORT}/json/close/${page.id}`);
    }

    // 6. the same test against a fake network, so the outcome is exact:
    //    every request answers at once, then no request answers at all.
    //    The first run gets one extra service that has no download entry: config.js invites adding
    //    services that way, and such a service must not stop the run.
    const fake = {
      good: "window.fetch = () => new Promise(r => setTimeout(r, 2));" +
        "window.Image = class { set src(v) { setTimeout(() => { if (this.onload) this.onload(); }, 5); } };",
      bad: "window.fetch = () => Promise.reject(new TypeError('offline'));" +
        "window.Image = class { set src(v) { setTimeout(() => { if (this.onerror) this.onerror(); }, 5); } };"
    };
    const sixServices = Object.assign({}, CONFIG, {
      targets: CONFIG.targets.concat([
        { id: 'nodl', name: 'NoDownload', desc: 'no download entry', site: 'https://example.invalid/', latencyUrl: 'https://example.invalid/ping' }
      ])
    });
    for (const [name, source, label] of [['good', fake.good + // fixed before config.js runs, so that file cannot overwrite it
      "Object.defineProperty(window, 'SPEEDTEST_CONFIG', { value: " + JSON.stringify(sixServices) + " });", 'instant answers'],
    ['bad', fake.bad, 'no answers at all']]) {
      page = await openPage();
      await page.c.send('Page.enable');
      await page.c.send('Page.addScriptToEvaluateOnNewDocument', { source });
      await goto(page.c, { width: 1280, height: 900 });
      await runTest(page.c);
      // a fake run cannot legitimately take longer than about a minute
      check('test finishes with ' + label, await waitDone(page.c, 120000));
      // the last cell falls back to the "Testing…" text of a run that never finished
      const cells = JSON.parse(await evalJs(page.c,
        "JSON.stringify([...document.querySelectorAll('.row')].map(r => ['cold', 'lat', 'jit', 'loss', 'dl']" +
        ".map(k => r.querySelector('.m-' + k + ' .value').textContent)" +
        ".concat((r.querySelector('.score') || r.querySelector('.status') || r.querySelector('.m-final')).textContent)))"));
      console.log('fake network, ' + label + ':', JSON.stringify(cells));
      if (name === 'good') {
        const grades = await evalJs(page.c, "[...document.querySelectorAll('.row .badge')].map(b => b.textContent).join('')");
        check('instant answers give every service 100 points and grade A, the one without a download entry included',
          cells.length === 6 && cells.every(c => c[5] === '100') && grades === 'AAAAAA' && cells.some(c => c[4] === '—'), { cells, grades });
        const seconds = Number((/\d+/.exec((await snapshot(page.c)).hint) || [])[0]);
        check('the checks really span about half a minute', seconds >= 22 && seconds <= 45, seconds);
      } else {
        check('no answers give 100% failed and "Can’t connect" for every service',
          cells.length === 5 && cells.every(c => c[3] === '100%' && c[5] === 'Can’t connect'), cells);
        check('a service that could not be measured shows plain dashes', await evalJs(page.c,
          "[...document.querySelectorAll('.row')].every(r => ['cold', 'lat', 'jit', 'dl'].every(k => r.querySelector('.m-' + k + ' .value').className === 'value dim'))"));
        const seconds = Number((/\d+/.exec((await snapshot(page.c)).hint) || [])[0]);
        check('a service that never answers is given up on quickly', seconds <= 8, seconds);
      }
      check('no page errors with ' + label, page.errors.length === 0, page.errors);
      await shot(page.c, 'd4-fake-' + name, false);
      await fetch(`http://127.0.0.1:${PORT}/json/close/${page.id}`);
    }
  } finally {
    if (browser) spawnSync('taskkill', ['/PID', String(browser.pid), '/T', '/F'], { stdio: 'ignore' });
    // the browser profile is several hundred files: remove it, only the screenshots stay
    for (let i = 0; i < 12; i++) {
      try { rmSync(PROFILE, { recursive: true, force: true }); break; } catch { await sleep(500); }
    }
  }

  console.log(failures.length ? 'RESULT: ' + failures.length + ' FAILED: ' + failures.join(' | ') : 'RESULT: ALL PASSED');
  process.exit(failures.length ? 1 : 0);
}

main().catch(e => { console.error('VERIFY SCRIPT ERROR:', e); process.exit(2); });
