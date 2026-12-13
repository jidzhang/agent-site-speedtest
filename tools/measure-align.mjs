// One-off: measure header vs data cell alignment on the desktop table.
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9335;
const BASE = 'http://127.0.0.1:8787/';
const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..', '.verify');
const SHOTS = join(ROOT, 'shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));

class CDP {
  constructor(ws) {
    this.ws = ws; this.id = 0; this.pending = new Map();
    ws.addEventListener('message', ev => {
      const m = JSON.parse(ev.data);
      if (m.id) { const p = this.pending.get(m.id); if (p) { this.pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result); } }
    });
  }
  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++this.id;
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
}

async function main() {
  let browser = null;
  try {
    rmSync(join(ROOT, 'profile-m'), { recursive: true, force: true });
    mkdirSync(SHOTS, { recursive: true });
    browser = spawn(EDGE, [
      '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions',
      `--user-data-dir=${join(ROOT, 'profile-m')}`, `--remote-debugging-port=${PORT}`, 'about:blank'
    ], { stdio: 'ignore' });
    let ok = false;
    for (let i = 0; i < 60 && !ok; i++) {
      try { await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); ok = true; } catch { await sleep(500); }
    }
    const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });
    const c = new CDP(ws);
    await c.send('Page.enable');
    await c.send('Runtime.enable');
    await c.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    await c.send('Page.navigate', { url: BASE });
    for (let i = 0; i < 40; i++) {
      const r = await c.send('Runtime.evaluate', { expression: "document.readyState === 'complete' && !!document.querySelector('.row')", returnByValue: true });
      if (r.result.value) break;
      await sleep(250);
    }
    // run the real test and measure the done state (values filled in)
    await c.send('Runtime.evaluate', { expression: "document.getElementById('start-btn').click()" });
    for (let i = 0; i < 240; i++) {
      const r = await c.send('Runtime.evaluate', { expression: "!document.getElementById('copy-btn').hidden", returnByValue: true });
      if (r.result.value) break;
      await sleep(500);
    }
    const m = await c.send('Runtime.evaluate', { expression: `JSON.stringify({
      head: [...document.querySelectorAll('#tbl thead th')].map(c => ({ t: c.textContent.trim().slice(0, 6), l: Math.round(c.getBoundingClientRect().left), r: Math.round(c.getBoundingClientRect().right), align: getComputedStyle(c).textAlign })),
      row1: [...document.querySelectorAll('#tbl tbody tr')[0].querySelectorAll('td')].map(c => ({ t: (c.querySelector('.value') || c).textContent.trim().slice(0, 8), l: Math.round(c.getBoundingClientRect().left), r: Math.round(c.getBoundingClientRect().right), align: getComputedStyle(c).textAlign, disp: getComputedStyle(c).display }))
    })`, returnByValue: true });
    console.log(m.result.value);
    const shot = await c.send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(SHOTS, 'desktop-done-zh.png'), Buffer.from(shot.data, 'base64'));
    console.log('saved desktop-done-zh.png');
  } finally {
    // close the browser this script started, also when something above went wrong
    if (browser) spawnSync('taskkill', ['/PID', String(browser.pid), '/T', '/F'], { stdio: 'ignore' });
  }
}
main().catch(e => { console.error(e); process.exitCode = 2; });
