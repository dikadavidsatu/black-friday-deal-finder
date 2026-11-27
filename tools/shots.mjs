// Deal Beacon — screenshot runner. Serves app/ locally, opens each view from
// shots.json in a headless Chromium (via the shared CDP driver in
// ~/workspace/makefun-hunt/cdp/), waits for window.__shotReady, and saves a
// JPEG per view into screenshots/. Fails loudly on console errors or on any
// request that is not to the local server, so a bad shot never ships.
//
//   node tools/shots.mjs

import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectPage, evalJs, launchChrome, screenshot, sleep, waitFor } from '/home/hatch/workspace/makefun-hunt/cdp/cdp-lib.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const repo = join(here, '..');
const shots = (await import(join(repo, 'shots.json'), { with: { type: 'json' } })).default;
const PORT = 8123;
const BASE = `http://127.0.0.1:${PORT}`;

mkdirSync(join(repo, 'screenshots'), { recursive: true });

const server = spawn('node', ['serve.ts', '--port', String(PORT)], { cwd: repo, stdio: 'ignore' });
try {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`${BASE}/`);
      if (r.ok) break;
    } catch (_) {}
    await sleep(250);
  }
  for (const shot of shots) {
    const size = `${shot.viewport.width},${shot.viewport.height}`;
    const chrome = await launchChrome(size);
    try {
      const { send, events } = await connectPage(`${BASE}${shot.path}`);
      await waitFor(send, 'window.__shotReady === true', 60000);
      await sleep(400);
      const out = join(repo, 'screenshots', shot.file);
      await screenshot(send, out, 82);
      const cardCount = await evalJs(send, 'document.querySelectorAll(".card").length');
      const errs = events.filter(
        (e) =>
          (e.method === 'Log.entryAdded' && e.params.entry.level === 'error') ||
          e.method === 'Runtime.exceptionThrown',
      );
      const external = events.filter(
        (e) =>
          e.method === 'Network.requestWillBeSent' &&
          !e.params.request.url.startsWith('http://127.0.0.1:') &&
          !e.params.request.url.startsWith('http://localhost:'),
      );
      console.log(JSON.stringify({ file: shot.file, cards: cardCount, consoleErrors: errs.length, externalRequests: external.map((e) => e.params.request.url) }));
      if (errs.length > 0) throw new Error(`console errors in ${shot.file}`);
      if (external.length > 0) throw new Error(`external requests in ${shot.file}`);
    } finally {
      chrome.kill('SIGKILL');
    }
  }
  console.log('all shots done');
} finally {
  server.kill('SIGKILL');
  process.exit(0);
}
