// Deal Beacon — the board's controller: search, filters, sorting and the
// deal pages on hash routes. The site keeps no network calls: everything it
// shows comes from data.js, and the filters only re-render what is already
// on the page.
//
// Filter state can also start from the page's own query string, so a
// filtered view has an address of its own, e.g. ?cat=Audio&min=50:
//   q     text search across title, store and category
//   cat   one category, or All
//   store one store, or All
//   min   minimum discount percent (0, 25, 40 or 50)
//   sort  discount | saving | price | newlow
//
// window.__shotReady is false while a page renders and true once it is on
// screen, so a screenshot script knows when to capture.

import { CATEGORIES, DEALS, META, discountOf, savingOf } from './data.js';
import { board, dealPage, notFound } from './views.js';

const app = document.getElementById('app');
const grid = document.getElementById('grid');
const searchInput = document.getElementById('search');
const categoryBar = document.getElementById('categories');
const storeSelect = document.getElementById('store');
const minSelect = document.getElementById('min-off');
const sortSelect = document.getElementById('sort');
const countLine = document.getElementById('count');

const state = {
  query: '',
  category: 'All',
  store: 'All',
  minOff: 0,
  sort: 'discount',
};

function readQuery() {
  const params = new URLSearchParams(location.search);
  const q = params.get('q');
  const cat = params.get('cat');
  const store = params.get('store');
  const min = Number(params.get('min'));
  const sort = params.get('sort');
  if (q) state.query = q;
  if (cat && (cat === 'All' || CATEGORIES.includes(cat))) state.category = cat;
  if (store && (store === 'All' || META.stores.includes(store))) state.store = store;
  if ([0, 25, 40, 50].includes(min)) state.minOff = min;
  if (['discount', 'saving', 'price', 'newlow'].includes(sort)) state.sort = sort;
}

function applyFilters() {
  const q = state.query.trim().toLowerCase();
  let shown = DEALS.filter((d) => {
    if (state.category !== 'All' && d.category !== state.category) return false;
    if (state.store !== 'All' && d.store !== state.store) return false;
    if (discountOf(d) < state.minOff) return false;
    if (q && !`${d.title} ${d.store} ${d.category}`.toLowerCase().includes(q)) return false;
    return true;
  });
  const byDiscount = (a, b) => discountOf(b) - discountOf(a) || savingOf(b) - savingOf(a);
  const bySaving = (a, b) => savingOf(b) - savingOf(a);
  const byPrice = (a, b) => a.price - b.price;
  const byNewLow = (a, b) =>
    (a.verdict === 'new-low' ? 0 : 1) - (b.verdict === 'new-low' ? 0 : 1) || byDiscount(a, b);
  shown = shown.sort(
    state.sort === 'saving' ? bySaving : state.sort === 'price' ? byPrice : state.sort === 'newlow' ? byNewLow : byDiscount,
  );
  return shown;
}

function syncControls() {
  searchInput.value = state.query;
  storeSelect.value = state.store;
  minSelect.value = String(state.minOff);
  sortSelect.value = state.sort;
  categoryBar.querySelectorAll('button').forEach((b) => {
    const active = b.dataset.cat === state.category;
    b.classList.toggle('active', active);
    b.setAttribute('aria-pressed', String(active));
  });
}

function renderBoard() {
  window.__shotReady = false;
  const shown = applyFilters();
  document.title = `${META.name} — ${META.tagline}`;
  grid.innerHTML = board(shown, DEALS.length, state);
  countLine.textContent = `Showing ${shown.length} of ${DEALS.length} deals`;
  const clear = grid.querySelector('#clear-filters');
  if (clear) {
    clear.addEventListener('click', () => {
      state.query = '';
      state.category = 'All';
      state.store = 'All';
      state.minOff = 0;
      syncControls();
      renderBoard();
    });
  }
  window.scrollTo(0, 0);
  window.__shotReady = true;
}

function render() {
  const match = location.hash.match(/^#\/deal\/([^/?]+)/);
  if (match) {
    window.__shotReady = false;
    const found = DEALS.find((d) => d.id === decodeURIComponent(match[1]));
    document.title = `${found ? found.title : 'Not found'} | ${META.name}`;
    app.hidden = false;
    grid.hidden = true;
    app.innerHTML = found ? dealPage(found) : notFound();
    window.scrollTo(0, 0);
    window.__shotReady = true;
    return;
  }
  app.hidden = true;
  app.innerHTML = '';
  grid.hidden = false;
  renderBoard();
}

function buildCategoryBar() {
  const all = document.createElement('button');
  all.type = 'button';
  all.dataset.cat = 'All';
  all.textContent = 'All';
  categoryBar.append(all);
  for (const cat of CATEGORIES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.cat = cat;
    b.textContent = cat;
    categoryBar.append(b);
  }
  categoryBar.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-cat]');
    if (!button) return;
    state.category = button.dataset.cat;
    syncControls();
    renderBoard();
  });
}

function buildStoreSelect() {
  for (const store of META.stores) {
    const option = document.createElement('option');
    option.value = store;
    option.textContent = store;
    storeSelect.append(option);
  }
}

searchInput.addEventListener('input', () => {
  state.query = searchInput.value;
  renderBoard();
});
storeSelect.addEventListener('change', () => {
  state.store = storeSelect.value;
  renderBoard();
});
minSelect.addEventListener('change', () => {
  state.minOff = Number(minSelect.value);
  renderBoard();
});
sortSelect.addEventListener('change', () => {
  state.sort = sortSelect.value;
  renderBoard();
});

readQuery();
buildCategoryBar();
buildStoreSelect();
syncControls();
window.addEventListener('hashchange', render);
render();
