// One-off: phone screenshots of the current page, to judge the mobile layout by eye.
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9334;
const BASE = 'http://127.0.0.1:8787/';
const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..', '.verify');
const SHOTS = join(ROOT, 'shots');

const sleep = ms => new Promise(r => setTimeout(r, ms));

class CDP {
  constructor(ws) {
    this.ws = ws; this.id = 0; this.pending = new Map(); this.listeners = [];
    ws.addEventListener('message', ev => {
      const m = JSON.parse(ev.data);
      if (m.id) { const p = this.pending.get(m.id); if (p) { this.pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result); } }
      else { for (const fn of this.listeners) fn(m); }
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

async function main() {
  rmSync(join(ROOT, 'profile-shot'), { recursive: true, force: true });
  mkdirSync(SHOTS, { recursive: true });
  const browser = spawn(EDGE, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions',
    `--user-data-dir=${join(ROOT, 'profile-shot')}`, `--remote-debugging-port=${PORT}`, 'about:blank'
  ], { stdio: 'ignore' });
  let ok = false;
  for (let i = 0; i < 60 && !ok; i++) {
    try { await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); ok = true; } catch { await sleep(500); }
  }
  if (!ok) throw new Error('browser did not start');

  for (const [name, w, h, lang, done] of [
    ['phone-idle-zh', 390, 844, 'zh', false],
    ['phone-done-zh', 390, 844, 'zh', true],
    ['phone-idle-ja', 360, 780, 'ja', false]
  ]) {
    const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });
    const c = new CDP(ws);
    const pageErrors = [];
    c.on(m => {
      if (m.method === 'Runtime.exceptionThrown') {
        pageErrors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
      }
    });
    await c.send('Page.enable');
    await c.send('Runtime.enable');
    await c.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true, screenWidth: w, screenHeight: h });
    await c.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await c.send('Page.navigate', { url: BASE });
    for (let i = 0; i < 40; i++) {
      const r = await c.send('Runtime.evaluate', { expression: "document.readyState === 'complete' && !!document.querySelector('.row')", returnByValue: true });
      if (r.result.value) break;
      await sleep(250);
    }
    const diag = await c.send('Runtime.evaluate', {
      expression: "JSON.stringify({fatal:(document.getElementById('fatal')||{}).textContent||'', vis:document.documentElement.style.visibility, rows:document.querySelectorAll('.row').length, h1:(document.getElementById('page-title')||{}).textContent||''})",
      returnByValue: true
    });
    console.log('DIAG', name, diag.result.value, 'exceptions:', JSON.stringify(pageErrors));
    if (lang !== 'en') {
      await c.send('Runtime.evaluate', { expression: `const s = document.getElementById('lang-select'); s.value = '${lang}'; s.dispatchEvent(new Event('change'));` });
    }
    if (done) {
      await c.send('Runtime.evaluate', { expression: "document.getElementById('start-btn').click()" });
      await sleep(3000);
    }
    await sleep(600);
    const full = await c.send('Runtime.evaluate', { expression: 'Math.ceil(document.documentElement.scrollHeight)', returnByValue: true });
    const shot = await c.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: w, height: Math.min(full.result.value, 2600), scale: 1 } });
    writeFileSync(join(SHOTS, name + '.png'), Buffer.from(shot.data, 'base64'));
    console.log('saved', name, 'height', full.result.value);
    await fetch(`http://127.0.0.1:${PORT}/json/close/${target.id}`);
  }
  spawnSync('taskkill', ['/PID', String(browser.pid), '/T', '/F'], { stdio: 'ignore' });
  console.log('done');
  process.exit(0);
}

import { spawnSync } from 'node:child_process';
main().catch(e => { console.error(e); process.exit(2); });
