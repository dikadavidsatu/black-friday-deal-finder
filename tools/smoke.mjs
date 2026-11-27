// Deal Beacon — filter smoke test. Serves app/, opens it in headless Chromium
// and drives the real controls: typing in search, clicking a category chip,
// changing the sort. Fails if any count is wrong or the page errors.
//
//   node tools/smoke.mjs

import { spawn } from 'node:child_process';
import { connectPage, evalJs, launchChrome, sleep, waitFor } from '/home/hatch/workspace/makefun-hunt/cdp/cdp-lib.mjs';

const PORT = 8124;
const BASE = `http://127.0.0.1:${PORT}`;
const repo = new URL('..', import.meta.url).pathname;

const server = spawn('node', ['serve.ts', '--port', String(PORT)], { cwd: repo, stdio: 'ignore' });
const failures = [];
const check = (name, got, want) => {
  const ok = got === want;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
  if (!ok) failures.push(name);
};
try {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`${BASE}/`);
      if (r.ok) break;
    } catch (_) {}
    await sleep(250);
  }
  const chrome = await launchChrome('1280,800');
  try {
    const { send, events } = await connectPage(`${BASE}/`);
    await waitFor(send, 'window.__shotReady === true', 60000);

    check('initial card count', await evalJs(send, 'document.querySelectorAll(".card").length'), 43);
    check('initial count line', await evalJs(send, 'document.getElementById("count").textContent'), 'Showing 43 of 43 deals');

    // Search: "dyson" should narrow to the three Dyson products.
    await evalJs(send, `(() => { const s = document.getElementById('search'); s.value = 'dyson'; s.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await sleep(200);
    check('search dyson count', await evalJs(send, 'document.querySelectorAll(".card").length'), 3);

    // Clear search, then pick the Toys chip: one deal.
    await evalJs(send, `(() => { const s = document.getElementById('search'); s.value = ''; s.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await evalJs(send, `(() => { [...document.querySelectorAll('#categories button')].find(b => b.dataset.cat === 'Toys').click(); return true; })()`);
    await sleep(200);
    check('toys chip count', await evalJs(send, 'document.querySelectorAll(".card").length'), 1);
    check('toys chip title', await evalJs(send, 'document.querySelector(".card h3").textContent'), 'Disney and Pixar Toy Story plush toys');

    // Back to All, sort by lowest price: the $10 deals come first.
    await evalJs(send, `(() => { [...document.querySelectorAll('#categories button')].find(b => b.dataset.cat === 'All').click(); return true; })()`);
    await evalJs(send, `(() => { const s = document.getElementById('sort'); s.value = 'price'; s.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
    await sleep(200);
    check('cheapest first', await evalJs(send, 'document.querySelector(".card .sale").textContent'), '$10');

    // Store filter: Walmart only.
    await evalJs(send, `(() => { const s = document.getElementById('store'); s.value = 'Walmart'; s.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
    await sleep(200);
    check('walmart count', await evalJs(send, 'document.querySelectorAll(".card").length'), 6);

    // Deal page: hash route renders the detail with its verdict and source.
    await evalJs(send, `(() => { location.hash = '#/deal/dyson-v9'; return true; })()`);
    await waitFor(send, 'window.__shotReady === true', 10000);
    check('deal title', await evalJs(send, 'document.querySelector(".detail h1").textContent'), 'Dyson V9 Motorbar cordless vacuum');
    check('deal verdict', await evalJs(send, 'document.querySelector(".detail .verdict").textContent'), 'NEW LOW');
    check('deal source present', await evalJs(send, 'document.querySelector(".detail .facts").textContent.includes("Yahoo Shopping")'), true);

    const errs = events.filter(
      (e) =>
        (e.method === 'Log.entryAdded' && e.params.entry.level === 'error') ||
        e.method === 'Runtime.exceptionThrown',
    );
    check('console errors', errs.length, 0);
  } finally {
    chrome.kill('SIGKILL');
  }
} finally {
  server.kill('SIGKILL');
  process.exit(failures.length ? 1 : 0);
}
