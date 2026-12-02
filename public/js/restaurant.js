import { api } from './api.js';
import {
  $,
  addDays,
  billSummaryHtml,
  calcAdvance,
  errorBox,
  esc,
  formatSlot,
  formatTaka,
  nowTimeInDhaka,
  param,
  renderNavbar,
  todayInDhaka,
} from './utils.js';

renderNavbar();

const PHONE_RE = /^01[3-9]\d{8}$/;
const page = $('#page');

let restaurant = null;
let selectedSlot = '';
const quantities = new Map(); // menuItemId -> qty

/* ------------------------------ rendering ------------------------------ */

function renderMenu() {
  if (restaurant.menuItems.length === 0) {
    $('#menu').innerHTML = '<p class="muted">This restaurant has no dishes available for pre-order right now.</p>';
    return;
  }
  const byCategory = new Map();
  for (const item of restaurant.menuItems) {
    if (!byCategory.has(item.category)) byCategory.set(item.category, []);
    byCategory.get(item.category).push(item);
  }
  $('#menu').innerHTML = [...byCategory.entries()]
    .map(
      ([category, items]) => `
      <div class="menu-category">
        <h4>${esc(category)}</h4>
        <ul class="menu-list">
          ${items
            .map((item) => {
              const qty = quantities.get(item.id) || 0;
              const control =
                qty === 0
                  ? `<button type="button" class="btn btn-secondary btn-sm" data-action="add" data-id="${esc(item.id)}">Add</button>`
                  : `<div class="qty">
                       <button type="button" class="btn btn-secondary" data-action="minus" data-id="${esc(item.id)}" aria-label="Remove one">−</button>
                       <span class="count">${qty}</span>
                       <button type="button" class="btn btn-primary" data-action="plus" data-id="${esc(item.id)}" aria-label="Add one" ${qty >= 50 ? 'disabled' : ''}>+</button>
                     </div>`;
              return `<li class="menu-item">
                <div><p class="name">${esc(item.name)}</p><p class="muted small">${formatTaka(item.price)}</p></div>
                ${control}
              </li>`;
            })
            .join('')}
        </ul>
      </div>`,
    )
    .join('');
}

function currentLines() {
  return restaurant.menuItems
    .filter((m) => (quantities.get(m.id) || 0) > 0)
    .map((m) => {
      const quantity = quantities.get(m.id);
      return { id: m.id, name: m.name, quantity, subtotal: m.price * quantity };
    });
}

function renderBill() {
  const lines = currentLines();
  const total = lines.reduce((s, l) => s + l.subtotal, 0);
  const advance = calcAdvance(total, restaurant.advancePercentage);
  $('#bill').innerHTML = billSummaryHtml({
    lines,
    totalBill: total,
    advancePercentage: restaurant.advancePercentage,
    advanceAmount: advance,
    note: 'Final amounts are calculated by the server from current menu prices.',
  });
  $('#submitBtn').textContent = `Pay Bill · Advance ${formatTaka(advance)}`;
}

function availableSlots() {
  const date = $('#date').value;
  if (date !== todayInDhaka()) return restaurant.timeSlots;
  const now = nowTimeInDhaka();
  return restaurant.timeSlots.filter((s) => s > now);
}

function renderSlotPicker() {
  const slots = availableSlots();
  if (!slots.includes(selectedSlot)) selectedSlot = '';
  $('#slotPicker').innerHTML = slots.length
    ? slots
        .map((s) => `<button type="button" class="slot-btn${s === selectedSlot ? ' selected' : ''}" data-slot="${esc(s)}">${formatSlot(s)}</button>`)
        .join('')
    : '<p class="small" style="color:var(--red)">No slots left for this date. Please choose another day.</p>';
}

function openBookingForm() {
  $('#bookingCard').classList.remove('hidden');
  $('#submitBtn').classList.remove('hidden');
  $('#openBooking').classList.add('hidden');
  $('#openBooking2').classList.add('hidden');
  $('#bookingCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function showFormError(message) {
  $('#formError').innerHTML = message ? `<div class="alert alert-error">${esc(message)}</div>` : '';
}

/* ------------------------------ events ------------------------------ */

function bindEvents() {
  $('#openBooking').addEventListener('click', openBookingForm);
  $('#openBooking2').addEventListener('click', openBookingForm);

  $('#menu').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const id = btn.dataset.id;
    const current = quantities.get(id) || 0;
    const next = btn.dataset.action === 'minus' ? current - 1 : Math.min(current + 1, 50);
    if (next <= 0) quantities.delete(id);
    else quantities.set(id, next);
    renderMenu();
    renderBill();
  });

  $('#slotPicker').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-slot]');
    if (!btn) return;
    selectedSlot = btn.dataset.slot;
    renderSlotPicker();
  });

  $('#date').addEventListener('change', renderSlotPicker);
  $('#phone').addEventListener('input', (e) => {
    e.target.value = e.target.value.replace(/\D/g, '').slice(0, 11);
  });

  $('#bookingForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    showFormError('');
    const name = $('#name').value.trim();
    const phone = $('#phone').value.trim();
    const guests = Number($('#guests').value);
    const lines = currentLines();

    if (name.length < 2) return showFormError('Please enter your name.');
    if (!PHONE_RE.test(phone)) return showFormError('Enter a valid Bangladeshi mobile number (e.g. 01712345678).');
    if (!$('#date').value) return showFormError('Please choose a booking date.');
    if (!selectedSlot) return showFormError('Please select an arrival time slot.');
    if (!Number.isInteger(guests) || guests < 1 || guests > 50) return showFormError('Guests must be between 1 and 50.');
    if (lines.length === 0) return showFormError('Please pre-order at least one item from the menu.');

    const btn = $('#submitBtn');
    btn.disabled = true;
    btn.textContent = 'Creating booking…';
    try {
      const booking = await api.createBooking({
        restaurantId: restaurant.id,
        customerName: name,
        customerPhone: phone,
        bookingDate: $('#date').value,
        arrivalTime: selectedSlot,
        guestsCount: guests,
        items: lines.map((l) => ({ menuItemId: l.id, quantity: l.quantity })),
      });
      window.location.href = `/payment.html?booking=${encodeURIComponent(booking.id)}`;
    } catch (err) {
      showFormError(err.message);
      btn.disabled = false;
      renderBill();
    }
  });
}

/* ------------------------------ init ------------------------------ */

async function init() {
  const id = param('id');
  try {
    restaurant = await api.getRestaurant(id);
  } catch (err) {
    page.innerHTML = errorBox(err.message);
    return;
  }

  document.title = `${restaurant.name} — Less Rush`;
  page.innerHTML = '';
  page.appendChild($('#pageTemplate').content.cloneNode(true));

  $('#rName').textContent = restaurant.name;
  $('#rAddress').textContent = restaurant.address;
  $('#rPhone').textContent = `📞 ${restaurant.phone}`;
  $('#rAdvance').textContent = `${restaurant.advancePercentage}% advance required`;
  $('#allSlots').innerHTML = restaurant.timeSlots.map((s) => `<span class="chip">${formatSlot(s)}</span>`).join('');

  const today = todayInDhaka();
  const dateInput = $('#date');
  dateInput.min = today;
  dateInput.max = addDays(today, 60);
  dateInput.value = today;

  renderMenu();
  renderBill();
  renderSlotPicker();
  bindEvents();
}

init();
