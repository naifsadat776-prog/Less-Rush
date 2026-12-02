import { api, getSession } from './api.js';
import { $, esc, formatDate, formatSlot, formatTaka, providerLabel, renderNavbar, STATUS_LABELS, statusBadge, todayInDhaka } from './utils.js';

const session = getSession();
if (!session) window.location.replace('/owner-login.html');
renderNavbar('dashboard');

const ACTIONS = {
  ARRIVED: { label: 'Mark arrived', cls: 'btn-warning' },
  COMPLETED: { label: 'Complete', cls: 'btn-success' },
  CANCELLED: { label: 'Cancel', cls: 'btn-danger' },
};

let bookings = [];
let updatingId = null;
let searchTimer = null;

/* ------------------------------ helpers ------------------------------ */

function handleError(err) {
  if (err.status === 401) {
    window.location.replace('/owner-login.html');
    return;
  }
  showMessage(err.message, 'error');
}

function showMessage(text, type = 'success') {
  $('#message').innerHTML = text ? `<div class="alert alert-${type}">${esc(text)}</div>` : '';
}

function filters() {
  return {
    date: $('#fDate').value || undefined,
    status: $('#fStatus').value || undefined,
    search: $('#fSearch').value.trim() || undefined,
  };
}

/* ------------------------------ rendering ------------------------------ */

function renderStats(s) {
  $('#title').textContent = `${s.restaurant.name} — Dashboard`;
  const stat = (k, v, color = '') => `<div class="stat"><p class="k">${k}</p><p class="v" style="${color}">${v}</p></div>`;
  $('#stats').innerHTML = [
    stat('Total tokens', s.totalTokens, 'color:var(--brand)'),
    stat("Today's tokens", s.todayTokens),
    stat('Awaiting arrival', s.byStatus.CONFIRMED, 'color:var(--blue)'),
    stat('Arrived (dining)', s.byStatus.ARRIVED, 'color:var(--amber)'),
    stat('Completed', s.byStatus.COMPLETED, 'color:var(--green)'),
    stat('Cancelled', s.byStatus.CANCELLED, 'color:var(--red)'),
    stat('Advance collected', formatTaka(s.totalAdvanceCollected)),
    stat('Pre-order value', formatTaka(s.totalPreOrderValue)),
  ].join('');
}

function renderTable() {
  if (bookings.length === 0) {
    $('#table').innerHTML = '<div class="card empty">No confirmed bookings match these filters yet.</div>';
    return;
  }
  const rows = bookings
    .map((b) => {
      const items = b.items.slice(0, 3).map((i) => `<li><strong>${i.quantity}×</strong> ${esc(i.name)}</li>`).join('');
      const more = b.items.length > 3 ? `<li class="muted">+${b.items.length - 3} more</li>` : '';
      const busy = updatingId === b.id;
      const actions = b.allowedNextStatuses
        .filter((s) => ACTIONS[s])
        .map(
          (s) =>
            `<button type="button" class="btn btn-sm ${ACTIONS[s].cls}" data-action="${s}" data-id="${esc(b.id)}" ${busy ? 'disabled' : ''}>${
              busy ? '…' : ACTIONS[s].label
            }</button>`,
        )
        .join('');
      return `<tr>
        <td><span class="token-badge">${esc(b.tokenCode)}</span></td>
        <td><strong>${esc(b.customerName)}</strong><br /><a class="muted small" href="tel:${esc(b.customerPhone)}">${esc(b.customerPhone)}</a></td>
        <td style="white-space:nowrap"><strong>${esc(formatSlot(b.arrivalTime))}</strong><br /><span class="muted small">${esc(formatDate(b.bookingDate))}</span></td>
        <td><strong>${b.guestsCount}</strong></td>
        <td><ul class="items-mini">${items}${more}</ul></td>
        <td class="small" style="white-space:nowrap">
          <strong>${formatTaka(b.totalBill)}</strong><br />
          <span class="paid">Paid ${formatTaka(b.advancePaid)}</span><br />
          <span class="due">Due ${formatTaka(b.remainingDue)}</span>
        </td>
        <td>${statusBadge(b.status)}</td>
        <td><div class="actions">
          <button type="button" class="btn btn-sm btn-secondary" data-action="view" data-id="${esc(b.id)}">Details</button>${actions}
        </div></td>
      </tr>`;
    })
    .join('');

  $('#table').innerHTML = `
    <div class="table-wrap">
      <table class="bookings">
        <thead><tr>
          <th>Token</th><th>Customer</th><th>Date &amp; arrival</th><th>Guests</th>
          <th>Pre-order</th><th>Bill</th><th>Status</th><th style="text-align:right">Actions</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

function openModal(b) {
  const items = b.items
    .map(
      (i) => `<tr><td>${esc(i.name)}</td><td class="c"><strong>${i.quantity}</strong></td><td class="r">${formatTaka(i.unitPrice)}</td><td class="r"><strong>${formatTaka(
        i.subtotal,
      )}</strong></td></tr>`,
    )
    .join('');
  $('#modalRoot').innerHTML = `
    <div class="modal-backdrop" id="backdrop">
      <div class="modal" role="dialog" aria-modal="true">
        <div class="modal-head">
          <div><p class="muted small" style="font-weight:700;text-transform:uppercase">Token</p><h2 class="mono" style="font-size:1.6rem">${esc(b.tokenCode)}</h2></div>
          <div style="display:flex;gap:8px;align-items:center">${statusBadge(b.status)}<button type="button" class="modal-close" id="closeModal" aria-label="Close">×</button></div>
        </div>
        <dl class="facts">
          <div><dt>Customer</dt><dd>${esc(b.customerName)}</dd></div>
          <div><dt>Phone</dt><dd><a href="tel:${esc(b.customerPhone)}">${esc(b.customerPhone)}</a></dd></div>
          <div><dt>Date</dt><dd>${esc(formatDate(b.bookingDate))}</dd></div>
          <div><dt>Arrival</dt><dd>${esc(formatSlot(b.arrivalTime))}</dd></div>
          <div><dt>Guests</dt><dd>${b.guestsCount}</dd></div>
          ${b.payment ? `<div><dt>Paid via</dt><dd>${providerLabel(b.payment.provider)} · <span class="mono small">${esc(b.payment.transactionId)}</span></dd></div>` : ''}
        </dl>
        <h3 style="font-size:.95rem">Pre-ordered items</h3>
        <table class="items" style="margin-top:6px">
          <thead><tr><th>Item</th><th class="c">Qty</th><th class="r">Unit</th><th class="r">Subtotal</th></tr></thead>
          <tbody>${items}</tbody>
        </table>
        <div class="totals-box">
          <div class="row bold"><span>Total bill</span><span>${formatTaka(b.totalBill)}</span></div>
          <div class="row muted"><span>Advance required</span><span>${formatTaka(b.advanceRequired)}</span></div>
          <div class="row paid"><span>Advance paid</span><span>${formatTaka(b.advancePaid)}</span></div>
          <div class="row bold due" style="border-top:1px solid var(--border);padding-top:6px;font-size:1.05rem"><span>Collect at restaurant</span><span>${formatTaka(b.remainingDue)}</span></div>
        </div>
      </div>
    </div>`;
  const close = () => ($('#modalRoot').innerHTML = '');
  $('#closeModal').addEventListener('click', close);
  $('#backdrop').addEventListener('click', (e) => {
    if (e.target.id === 'backdrop') close();
  });
}

/* ------------------------------ data ------------------------------ */

async function load() {
  const btn = $('#refreshBtn');
  btn.disabled = true;
  btn.textContent = 'Refreshing…';
  try {
    const [summary, list] = await Promise.all([api.ownerSummary(), api.ownerBookings(filters())]);
    renderStats(summary);
    bookings = list;
    renderTable();
  } catch (err) {
    handleError(err);
  } finally {
    btn.disabled = false;
    btn.textContent = '↻ Refresh';
  }
}

async function updateStatus(id, status) {
  const b = bookings.find((x) => x.id === id);
  if (!b) return;
  if (status === 'CANCELLED' && !window.confirm(`Cancel booking ${b.tokenCode}? This cannot be undone.`)) return;

  updatingId = id;
  renderTable();
  showMessage('');
  try {
    const updated = await api.updateBookingStatus(id, status);
    bookings = bookings.map((x) => (x.id === id ? updated : x));
    showMessage(`${updated.tokenCode} marked as ${STATUS_LABELS[updated.status].toLowerCase()}.`);
    renderStats(await api.ownerSummary());
  } catch (err) {
    handleError(err);
  } finally {
    updatingId = null;
    renderTable();
  }
}

/* ------------------------------ init ------------------------------ */

if (session) {
  $('#signedInAs').textContent = `Signed in as ${session.username}`;
  $('#title').textContent = `${session.restaurantName} — Dashboard`;
  $('#fDate').value = todayInDhaka();

  $('#refreshBtn').addEventListener('click', load);
  $('#fDate').addEventListener('change', load);
  $('#fStatus').addEventListener('change', load);
  $('#fSearch').addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(load, 350);
  });
  $('#todayBtn').addEventListener('click', () => {
    $('#fDate').value = todayInDhaka();
    load();
  });
  $('#allBtn').addEventListener('click', () => {
    $('#fDate').value = '';
    $('#fSearch').value = '';
    $('#fStatus').value = '';
    load();
  });

  $('#table').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const { action, id } = btn.dataset;
    if (action === 'view') {
      const b = bookings.find((x) => x.id === id);
      if (b) openModal(b);
    } else {
      updateStatus(id, action);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') $('#modalRoot').innerHTML = '';
  });

  load();
  setInterval(load, 30000); // new tokens appear automatically
}
