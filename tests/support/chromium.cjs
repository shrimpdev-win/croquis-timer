const fs = require('node:fs/promises');
const { existsSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { setTimeout: delay } = require('node:timers/promises');

function findBrowser() {
  const locations = [process.env.CHROMIUM_PATH,
    ...[process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA]
      .filter(Boolean).flatMap(dir => [
        path.join(dir, 'Microsoft/Edge/Application/msedge.exe'),
        path.join(dir, 'Google/Chrome/Application/chrome.exe'),
      ]),
    '/usr/bin/chromium', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
  const exe = locations.find(p => p && existsSync(p));
  if (!exe) throw new Error('Set CHROMIUM_PATH to an installed Chromium or Microsoft Edge executable.');
  return exe;
}

async function connect(url) {
  const socket = new WebSocket(url);
  const waiters = new Map();
  const errors = [];
  let id = 0;
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('CDP connection timed out')), 10000);
    socket.onopen = () => { clearTimeout(timer); resolve(); };
    socket.onerror = () => { clearTimeout(timer); reject(new Error('CDP connection failed')); };
  });
  socket.onmessage = event => {
    const msg = JSON.parse(event.data);
    const waiter = waiters.get(msg.id);
    if (waiter) {
      clearTimeout(waiter.timer);
      waiters.delete(msg.id);
      if (msg.error) waiter.reject(new Error(msg.error.message));
      else waiter.resolve(msg.result);
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      errors.push(d.exception?.description || d.text);
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      errors.push(msg.params.args.map(arg => arg.value ?? arg.description).join(' '));
    }
    if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') errors.push(msg.params.entry.text);
  };
  socket.onclose = () => {
    for (const w of waiters.values()) { clearTimeout(w.timer); w.reject(new Error('CDP disconnected')); }
    waiters.clear();
  };
  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const token = ++id;
      const timer = setTimeout(() => { waiters.delete(token); reject(new Error(method + ' timed out')); }, 15000);
      waiters.set(token, { resolve, reject, timer });
      socket.send(JSON.stringify({ id: token, method, params }));
    });
  }
  async function evaluate(expression) {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  }
  return { send, errors, evaluate, close: () => socket.close() };
}

async function launchBrowser() {
  if (!globalThis.WebSocket) throw new Error('Browser checks require Node.js 22+');
  const exe = findBrowser();
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'croquis-qa-'));
  const child = spawn(exe, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'],
    { stdio: 'ignore', windowsHide: true });
  let endpoint, browser, launchError;
  child.once('error', e => { launchError = e; });
  async function close() {
    if (child.pid && child.exitCode === null && child.signalCode === null) {
      const closed = once(child, 'exit');
      if (browser) await browser.send('Browser.close').catch(() => {});
      else child.kill();
      const timeout = new AbortController();
      try {
        await Promise.race([closed, delay(4000, null, { signal: timeout.signal }).then(() => child.kill())]);
        await closed;
      } finally { timeout.abort(); }
    }
    browser?.close();
    await fs.rm(profile, { recursive: true, force: true, maxRetries: 6, retryDelay: 200 });
  }
  try {
    for (let i = 0; i < 150; i++) {
      if (launchError) throw launchError;
      if (child.exitCode !== null) throw new Error('Chromium exited during startup: ' + child.exitCode);
      const portFile = await fs.readFile(path.join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '');
      const [port, wsPath] = portFile.trim().split(/\r?\n/);
      if (port && wsPath) {
        endpoint = '127.0.0.1:' + Number(port);
        browser = await connect('ws://' + endpoint + wsPath);
        break;
      }
      await delay(100);
    }
    if (!browser) throw new Error('Chromium debugging endpoint timed out');
    async function newPage() {
      const { browserContextId } = await browser.send('Target.createBrowserContext');
      const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank', browserContextId });
      const targets = await (await fetch('http://' + endpoint + '/json/list')).json();
      const page = await connect(targets.find(t => t.id === targetId).webSocketDebuggerUrl);
      await Promise.all(['Page.enable', 'Runtime.enable', 'Log.enable'].map(m => page.send(m)));
      return { ...page, dispose: async () => {
        page.close();
        await browser.send('Target.disposeBrowserContext', { browserContextId });
      } };
    }
    return { newPage, close };
  } catch (e) { await close(); throw e; }
}

module.exports = { launchBrowser };
