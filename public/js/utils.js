import { getSession, logout } from './api.js';

/** Always use this before putting any data into innerHTML (prevents XSS). */
export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const param = (name) => new URLSearchParams(window.location.search).get(name) || '';

export const formatTaka = (n) => `৳${Number(n).toLocaleString('en-IN')}`;

/** "19:30" → "7:30 PM" */
export function formatSlot(slot) {
  const [h, m] = slot.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return slot;
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
}

/** "2026-12-05" → "Sat, 5 Dec 2026" */
export function formatDate(date) {
  const d = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return date;
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export const todayInDhaka = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

export const nowTimeInDhaka = () =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dhaka', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());

export function addDays(date, days) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Same formula as the server (the server's number is final). */
export const calcAdvance = (total, pct) => Math.ceil((total * pct) / 100);
export const providerLabel = (p) => (p === 'BKASH' ? 'bKash' : 'Nagad');

export const STATUS_LABELS = {
  PENDING_PAYMENT: 'Pending payment',
  CONFIRMED: 'Confirmed',
  ARRIVED: 'Arrived',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};
export const statusBadge = (s) => `<span class="status status-${esc(s)}">${esc(STATUS_LABELS[s] || s)}</span>`;

/** Renders the shared top navigation into <header id="navbar">. */
export function renderNavbar(active = '') {
  const el = document.getElementById('navbar');
  if (!el) return;
  const session = getSession();
  const link = (href, label, key) => `<a href="${href}" class="nav-link${active === key ? ' active' : ''}">${label}</a>`;
  el.className = 'navbar no-print';
  el.innerHTML = `
    <div class="navbar-inner">
      <a href="/" class="logo"><span class="logo-mark">L</span><span>Less<span class="accent">Rush</span></span></a>
      <nav class="nav-links">
        ${link('/', 'Restaurants', 'home')}
        ${
          session
            ? `${link('/owner-dashboard.html', 'Dashboard', 'dashboard')}<button type="button" id="logoutBtn" class="btn btn-secondary btn-sm">Log out</button>`
            : link('/owner-login.html', 'Owner login', 'login')
        }
      </nav>
    </div>`;
  const btn = document.getElementById('logoutBtn');
  if (btn) {
    btn.addEventListener('click', () => {
      logout();
      window.location.href = '/owner-login.html';
    });
  }
}

/** Renders the bill summary card used on the restaurant and payment pages. */
export function billSummaryHtml({ title = 'Bill summary', lines, totalBill, advancePercentage, advanceAmount, note = '' }) {
  const remaining = Math.max(totalBill - advanceAmount, 0);
  const list = lines.length
    ? `<ul class="bill-lines">${lines
        .map((l) => `<li><span>${esc(l.name)} <span class="muted">× ${l.quantity}</span></span><strong>${formatTaka(l.subtotal)}</strong></li>`)
        .join('')}</ul>`
    : '<p class="muted small">No items selected yet. Add dishes from the menu to pre-order.</p>';
  return `
    <h2>${esc(title)}</h2>
    ${list}
    <div class="bill-totals">
      <div class="row bold"><span>Total bill</span><span>${formatTaka(totalBill)}</span></div>
      <div class="row advance-row"><span>Advance payable (${advancePercentage}%)</span><span>${formatTaka(advanceAmount)}</span></div>
      <div class="row muted"><span>Pay at restaurant</span><span>${formatTaka(remaining)}</span></div>
    </div>
    ${note ? `<p class="muted small" style="margin-top:10px">${esc(note)}</p>` : ''}`;
}

export function errorBox(message, backHref = '/') {
  return `<div class="card" style="max-width:440px;margin:40px auto;text-align:center">
    <p style="color:var(--red)">${esc(message)}</p>
    <a href="${backHref}" class="btn btn-secondary" style="margin-top:16px">Back to restaurants</a>
  </div>`;
}
