import { api } from './api.js';
import { $, billSummaryHtml, errorBox, esc, formatDate, formatSlot, formatTaka, param, providerLabel, renderNavbar } from './utils.js';

renderNavbar();

const TXN_RE = /^[A-Z0-9]{8,20}$/;
const page = $('#page');
let booking = null;
let provider = '';

const goToToken = (code) => window.location.replace(`/token.html?code=${encodeURIComponent(code)}`);

function selectProvider(p) {
  provider = p;
  document.querySelectorAll('.provider-btn').forEach((b) => b.classList.toggle('selected', b.dataset.provider === p));
  $('#payCard').classList.remove('hidden');
  $('#provName').textContent = providerLabel(p);
  $('#merchantNo').textContent = p === 'BKASH' ? booking.restaurant.bkashNumber : booking.restaurant.nagadNumber;
  $('#txnError').innerHTML = '';
  $('#txn').focus();
}

function showError(message) {
  $('#txnError').innerHTML = `<div class="alert alert-error" role="alert"><strong>Payment not verified</strong><br />${esc(message)}</div>`;
}

function bindEvents() {
  document.querySelectorAll('.provider-btn').forEach((btn) => btn.addEventListener('click', () => selectProvider(btn.dataset.provider)));

  $('#copyBtn').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('#merchantNo').textContent);
      $('#copyBtn').textContent = 'Copied!';
      setTimeout(() => ($('#copyBtn').textContent = 'Copy'), 1500);
    } catch {
      /* clipboard not available — number is visible on screen */
    }
  });

  $('#txn').addEventListener('input', (e) => {
    e.target.value = e.target.value.replace(/\s/g, '').toUpperCase();
  });

  $('#txnForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const txn = $('#txn').value.trim().toUpperCase();
    if (!provider) return showError('Please choose bKash or Nagad first.');
    if (!TXN_RE.test(txn)) return showError('Transaction ID must be 8–20 letters or digits, exactly as shown in your SMS.');

    const btn = $('#verifyBtn');
    btn.disabled = true;
    btn.textContent = 'Verifying payment…';
    $('#txnError').innerHTML = '';
    try {
      const result = await api.verifyPayment(booking.id, provider, txn);
      goToToken(result.tokenPass.tokenCode);
    } catch (err) {
      if (err.code === 'BOOKING_NOT_PAYABLE' && err.details && err.details.tokenCode) return goToToken(err.details.tokenCode);
      showError(err.message);
      btn.disabled = false;
      btn.textContent = 'Verify & Confirm Booking';
    }
  });
}

async function init() {
  try {
    booking = await api.getBooking(param('booking'));
  } catch (err) {
    page.innerHTML = errorBox(err.message);
    return;
  }
  if (booking.status !== 'PENDING_PAYMENT' && booking.tokenCode) return goToToken(booking.tokenCode);

  page.innerHTML = '';
  page.appendChild($('#pageTemplate').content.cloneNode(true));

  $('#bookingInfo').textContent = `${booking.restaurant.name} · ${formatDate(booking.bookingDate)} at ${formatSlot(booking.arrivalTime)} · ${
    booking.guestsCount
  } guest${booking.guestsCount > 1 ? 's' : ''}`;
  $('#payAmount').textContent = formatTaka(booking.advanceRequired);
  $('#bill').innerHTML = billSummaryHtml({
    title: 'Your pre-order',
    lines: booking.items,
    totalBill: booking.totalBill,
    advancePercentage: booking.restaurant.advancePercentage,
    advanceAmount: booking.advanceRequired,
  });
  bindEvents();
}

init();
