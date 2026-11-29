// Take screenshots of the game with headless Chrome over CDP.
// Usage: node tools/shot.mjs <url> <out.jpg> [width] [height]
// Node 22+ stdlib only (global WebSocket, node:http, node:fs).
import { writeFileSync } from 'node:fs';
import { execFile } from 'node:child_process';

const CHROME = process.env.CHROME_BIN || `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const url = process.argv[2];
const out = process.argv[3];
const width = Number(process.argv[4] || 1280);
const height = Number(process.argv[5] || 800);
if (!url || !out) {
  console.error('usage: node tools/shot.mjs <url> <out.jpg> [width] [height]');
  process.exit(1);
}

const port = 9333 + Math.floor(Math.random() * 500);
const profDir = `/tmp/chrome-shot-${port}`;
const chrome = execFile(
  CHROME,
  [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    `--user-data-dir=${profDir}`,
    `--remote-debugging-port=${port}`,
    `--window-size=${width},${height}`,
    '--hide-scrollbars',
    'about:blank',
  ],
  () => {},
);
chrome.stdout.on('data', () => {});
chrome.stderr.on('data', () => {});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(path) {
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}${path}`);
      if (res.ok) return await res.json();
    } catch {}
    await sleep(200);
  }
  throw new Error('chrome devtools did not come up');
}

let target;
try {
  const targets = await getJson('/json/list');
  target = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  let id = 0;
  const pending = new Map();
  const events = [];
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    } else if (msg.method) {
      events.push(msg);
    }
  };
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      const mid = ++id;
      pending.set(mid, resolve);
      ws.send(JSON.stringify({ id: mid, method, params }));
    });
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url });
  // Wait for the page to load and the shot scene to render.
  let ready = false;
  for (let i = 0; i < 60; i++) {
    await sleep(250);
    const r = await send('Runtime.evaluate', { expression: 'document.title', returnByValue: true });
    const title = r?.result?.result?.value;
    const err = await send('Runtime.evaluate', { expression: 'window.__shotError || ""', returnByValue: true });
    const shotErr = err?.result?.result?.value;
    if (shotErr) throw new Error(`page error: ${shotErr}`);
    if (title === 'shot-ready') {
      ready = true;
      break;
    }
  }
  if (!ready) {
    const r = await send('Runtime.evaluate', { expression: 'document.title + " | " + document.body.innerText.slice(0,200)', returnByValue: true });
    throw new Error(`shot never became ready: ${JSON.stringify(r?.result?.result?.value)}`);
  }
  await sleep(400);
  const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
  const data = Buffer.from(shot.result.data, 'base64');
  writeFileSync(out, data);
  console.log(`wrote ${out} (${data.length} bytes)`);
  ws.close();
} finally {
  chrome.kill('SIGKILL');
}
