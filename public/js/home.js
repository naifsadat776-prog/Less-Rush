import { api } from './api.js';
import { $, esc, formatSlot, renderNavbar } from './utils.js';

renderNavbar('home');

const searchInput = $('#search');
const list = $('#list');
let timer = null;
let requestNo = 0;

function card(r) {
  const slots = r.timeSlots.slice(0, 4).map((s) => `<span class="chip">${formatSlot(s)}</span>`).join('');
  const more = r.timeSlots.length > 4 ? `<span class="muted small">+${r.timeSlots.length - 4} more</span>` : '';
  return `
    <a class="card restaurant-card" href="/restaurant.html?id=${encodeURIComponent(r.id)}">
      <div class="row" style="align-items:flex-start">
        <div>
          <h3>${esc(r.name)}</h3>
          <p class="muted small">${esc(r.address)}</p>
        </div>
        <span class="pill pill-brand">${r.advancePercentage}% advance</span>
      </div>
      <div>${slots}${more}</div>
      <div class="foot">
        <span class="muted">${r.menuItemCount} dishes available</span>
        <span class="cta">Book a table →</span>
      </div>
    </a>`;
}

async function load() {
  const term = searchInput.value.trim();
  const myRequest = ++requestNo;
  list.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
  $('#error').innerHTML = '';
  try {
    const restaurants = await api.searchRestaurants(term);
    if (myRequest !== requestNo) return; // a newer search already started
    $('#listTitle').textContent = term ? `Results for “${term}”` : 'Restaurants';
    $('#count').textContent = `${restaurants.length} found`;
    list.innerHTML = restaurants.length
      ? restaurants.map(card).join('')
      : '<div class="card empty" style="grid-column:1/-1">No restaurants match your search. Try another name.</div>';
  } catch (err) {
    if (myRequest !== requestNo) return;
    list.innerHTML = '';
    $('#error').innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
  }
}

searchInput.addEventListener('input', () => {
  clearTimeout(timer);
  timer = setTimeout(load, 300);
});

load();
