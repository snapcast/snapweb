// Renders the pictures in doc/img from dev/scene.html, see README.md.
//   node dev/pictures.mjs <path to Chrome or Edge> [scene ...]
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [browser, ...names] = process.argv.slice(2), PORT = 9333;
const scenes = names.length ? names : ['hero', 'rooms', 'groups', 'login'];
const out = new URL('../doc/img/', import.meta.url), profile = mkdtempSync(join(tmpdir(), 'snapweb-'));
mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const process_ = spawn(browser, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars', '--window-size=1920,1080', 'about:blank'], { stdio: 'ignore' });

try {
  let page;
  for (let i = 0; i < 50 && !page; ++i) {
    await sleep(200);
    page = await fetch(`http://127.0.0.1:${PORT}/json`).then(r => r.json()).then(tabs => tabs.find(tab => tab.type === 'page')).catch(() => null);
  }
  if (!page)
    throw new Error('The browser did not start');
  const socket = new WebSocket(page.webSocketDebuggerUrl), waiting = new Map();
  await new Promise(resolve => { socket.onopen = resolve; });
  socket.onmessage = ({ data }) => { const { id, result } = JSON.parse(data); waiting.get(id)?.(result); };
  let id = 0;
  const send = (method, params = {}) => new Promise(resolve => { waiting.set(++id, resolve); socket.send(JSON.stringify({ id, method, params })); });

  await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  for (const name of scenes) {
    await send('Page.navigate', { url: `http://127.0.0.1:5199/dev/scene.html?k=${name}` });
    let title = '';
    for (let i = 0; i < 75 && title !== 'ready'; ++i) {
      await sleep(200);
      title = (await send('Runtime.evaluate', { expression: 'document.title' })).result?.value;
    }
    if (title !== 'ready')
      throw new Error(`Scene ${name} did not get ready`);
    await sleep(800);
    const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88, clip: { x: 0, y: 0, width: 1920, height: 1080, scale: 1600 / 1920 } });
    writeFileSync(new URL(`${name}.jpg`, out), Buffer.from(data, 'base64'));
    console.log(name);
  }
  await send('Browser.close');
} finally {
  process_.kill();
  await sleep(1000);
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}
process.exit();
