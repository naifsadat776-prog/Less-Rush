import { api } from './api.js';
import { $, errorBox, esc, formatDate, formatSlot, formatTaka, param, providerLabel, renderNavbar, statusBadge } from './utils.js';

renderNavbar();

async function init() {
  const page = $('#page');
  let pass;
  try {
    pass = await api.getTokenPass(param('code'));
  } catch (err) {
    page.innerHTML = errorBox(err.message);
    return;
  }

  document.title = `${pass.tokenCode} — Less Rush`;
  const items = pass.items
    .map((i) => `<li class="row"><span>${esc(i.name)} <span class="muted">× ${i.quantity}</span></span><strong>${formatTaka(i.subtotal)}</strong></li>`)
    .join('');

  page.innerHTML = `
    <div class="pass-wrap">
      <div class="alert alert-success no-print" style="text-align:center">
        ✅ Payment verified — your table is booked! Show this token at the restaurant.
      </div>

      <div class="pass">
        <div class="pass-head">
          <p class="label-top">Less Rush Token Pass</p>
          <p class="token">${esc(pass.tokenCode)}</p>
          <p style="font-weight:700;font-size:1.1rem;margin-top:6px">${esc(pass.restaurant.name)}</p>
          <p class="small" style="opacity:.85">${esc(pass.restaurant.address)}</p>
        </div>
        <div class="pass-body">
          <div class="pass-facts">
            <div><p class="k">Date</p><p class="v">${esc(formatDate(pass.bookingDate))}</p></div>
            <div><p class="k">Arrival</p><p class="v">${esc(formatSlot(pass.arrivalTime))}</p></div>
            <div><p class="k">Guests</p><p class="v">${pass.guestsCount}</p></div>
          </div>

          <div class="row small">
            <span class="muted">${esc(pass.customerName)} · ${esc(pass.customerPhone)}</span>
            ${statusBadge(pass.status)}
          </div>

          <div>
            <p class="small muted" style="font-weight:700;text-transform:uppercase;letter-spacing:.08em">Pre-ordered items</p>
            <ul class="bill-lines" style="margin-top:6px">${items}</ul>
          </div>

          <div class="bill-totals" style="margin-top:0">
            <div class="row bold"><span>Total bill</span><span>${formatTaka(pass.totalBill)}</span></div>
            <div class="row paid"><span>Advance paid${pass.payment ? ` (${providerLabel(pass.payment.provider)})` : ''}</span><span>${formatTaka(pass.advancePaid)}</span></div>
            <div class="row due-row"><span>Due at restaurant</span><span>${formatTaka(pass.remainingDue)}</span></div>
            ${pass.payment ? `<p class="mono small muted" style="text-align:center">TrxID ${esc(pass.payment.transactionId)}</p>` : ''}
          </div>
        </div>
      </div>

      <div class="pass-actions no-print">
        <button type="button" class="btn btn-secondary" id="printBtn">Print / Save PDF</button>
        <a href="/" class="btn btn-primary">Done</a>
      </div>
      <p class="muted small no-print" style="text-align:center;margin-top:10px">
        Bookmark this page — you can reopen your pass any time with token ${esc(pass.tokenCode)}.
      </p>
    </div>`;

  $('#printBtn').addEventListener('click', () => window.print());
}

init();
