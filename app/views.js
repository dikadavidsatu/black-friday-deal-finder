// Deal Beacon — HTML for the board and the deal pages. Every value that comes
// from the data file is escaped before it reaches the page, and every price
// shown is computed from the same two numbers (price, was) so the discount
// on screen always matches the two prices.

import { discountOf, savingOf } from './data.js';

export const VERDICTS = {
  'new-low': { label: 'NEW LOW', hint: 'Lowest price reported this season' },
  strong: { label: 'STRONG PRICE', hint: 'A genuinely deep cut' },
  routine: { label: 'ROUTINE SALE', hint: 'A small cut — check before buying' },
};

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const usd = (n) =>
  '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });

export const checkedWhen = (iso) =>
  new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  }) + ' UTC';

function verdictBadge(d) {
  const v = VERDICTS[d.verdict] || VERDICTS.routine;
  return `<span class="verdict verdict-${d.verdict}" title="${escapeHtml(v.hint)}">${v.label}</span>`;
}

export function dealCard(d) {
  const pct = discountOf(d);
  return `<article class="card" data-id="${escapeHtml(d.id)}">
  <div class="card-top">
    <span class="tag">${escapeHtml(d.category)}</span>
    <span class="store">${escapeHtml(d.store)}</span>
  </div>
  <h3><a href="#/deal/${encodeURIComponent(d.id)}">${escapeHtml(d.title)}</a></h3>
  <p class="prices"><span class="sale">${usd(d.price)}</span>
    <s class="was">${usd(d.was)}</s>
    <span class="off">${pct}% off</span></p>
  <p class="save">You save ${usd(savingOf(d))}</p>
  <p>${verdictBadge(d)}</p>
  <p class="note">${escapeHtml(d.note)}</p>
  <p class="checked">Checked ${checkedWhen(d.checked)}</p>
  <p class="actions">
    <a class="btn store-btn" href="${escapeHtml(d.url)}" target="_blank" rel="noopener">View at ${escapeHtml(d.store)} ↗</a>
    <a class="btn ghost-btn" href="#/deal/${encodeURIComponent(d.id)}">Details</a>
  </p>
</article>`;
}

export function dealCards(deals) {
  if (deals.length === 0) {
    return `<p class="empty">No deals match those filters. <button type="button" id="clear-filters">Clear all filters</button> and start again.</p>`;
  }
  return deals.map(dealCard).join('\n');
}

export function board(deals, total, state) {
  const newLows = deals.filter((d) => d.verdict === 'new-low').length;
  return `<section class="stats" aria-label="Board summary">
    <div><strong>${total}</strong><span>deals on the board</span></div>
    <div><strong>${newLows}</strong><span>new lows in this view</span></div>
    <div><strong>${usd(deals.reduce((s, d) => s + savingOf(d), 0))}</strong><span>total savings shown</span></div>
  </section>
  <section class="board-head">
    <h2>${state.query || state.category !== 'All' || state.store !== 'All' || state.minOff > 0
      ? `Showing ${deals.length} of ${total} deals`
      : 'All deals, best discount first'}</h2>
    <p class="board-note">Every price was read from a deals source that names the store, on 27 Nov 2026. A “routine sale” is one we would not chase.</p>
  </section>
  <div class="grid">${dealCards(deals)}</div>`;
}

export function dealPage(d) {
  const pct = discountOf(d);
  const v = VERDICTS[d.verdict] || VERDICTS.routine;
  return `<p class="back"><a href="#/">&larr; All deals</a></p>
<article class="detail">
  <div class="card-top">
    <span class="tag">${escapeHtml(d.category)}</span>
    <span class="store">${escapeHtml(d.store)}</span>
  </div>
  <h1>${escapeHtml(d.title)}</h1>
  <p class="prices big"><span class="sale">${usd(d.price)}</span>
    <s class="was">${usd(d.was)}</s>
    <span class="off">${pct}% off</span></p>
  <p class="save">You save ${usd(savingOf(d))} off the usual price of ${usd(d.was)}.</p>
  <h2>Is it really a deal?</h2>
  <p>${verdictBadge(d)} <strong>${escapeHtml(v.hint)}.</strong></p>
  <p class="note big-note">${escapeHtml(d.note)}</p>
  <h2>Where this was checked</h2>
  <dl class="facts">
    <dt>Store</dt><dd>${escapeHtml(d.store)}</dd>
    <dt>Checked</dt><dd>${checkedWhen(d.checked)}</dd>
    <dt>Source</dt><dd>${escapeHtml(d.source)}</dd>
  </dl>
  <p class="actions">
    <a class="btn store-btn" href="${escapeHtml(d.url)}" target="_blank" rel="noopener">View it at ${escapeHtml(d.store)} ↗</a>
    <a class="btn ghost-btn" href="#/">Back to all deals</a>
  </p>
  <p class="fine">Prices move during Black Friday week — confirm the price on the store page before you buy. The link above opens the store’s own search for this product.</p>
</article>`;
}

export function notFound() {
  return `<h1>Deal not found</h1>
<p>There is no deal at this address. <a href="#/">See all deals</a>.</p>`;
}
