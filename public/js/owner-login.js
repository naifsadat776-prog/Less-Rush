import { api, getSession } from './api.js';
import { $, esc, renderNavbar } from './utils.js';

if (getSession()) window.location.replace('/owner-dashboard.html');
renderNavbar('login');

$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = $('#username').value.trim();
  const password = $('#password').value;
  const errorEl = $('#error');
  errorEl.innerHTML = '';

  if (!username || !password) {
    errorEl.innerHTML = '<div class="alert alert-error">Please enter your username and password.</div>';
    return;
  }

  const btn = $('#loginBtn');
  btn.disabled = true;
  btn.textContent = 'Signing in…';
  try {
    await api.ownerLogin(username, password);
    window.location.replace('/owner-dashboard.html');
  } catch (err) {
    errorEl.innerHTML = `<div class="alert alert-error" role="alert">${esc(err.message)}</div>`;
    btn.disabled = false;
    btn.textContent = 'Sign in';
  }
});
