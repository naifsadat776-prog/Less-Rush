// Small API client used by every page. Same origin as the server, so no CORS setup is needed.
const BASE = '/api/v1';
const SESSION_KEY = 'lessrush.ownerSession';

export class ApiError extends Error {
  constructor(status, message, code, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/* ---------------------------- owner session ---------------------------- */

export function getSession() {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    return s && typeof s.token === 'string' ? s : null;
  } catch {
    return null;
  }
}

function setSession(session) {
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    /* storage unavailable */
  }
}

export function logout() {
  setSession(null);
}

/* ------------------------------ core fetch ------------------------------ */

async function request(path, { method = 'GET', body, auth = false, query } = {}) {
  const params = new URLSearchParams();
  if (query) for (const [k, v] of Object.entries(query)) if (v) params.set(k, v);
  const qs = params.toString();

  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) {
    const session = getSession();
    if (!session) throw new ApiError(401, 'Please log in.', 'UNAUTHENTICATED');
    headers.Authorization = `Bearer ${session.token}`;
  }

  let res;
  try {
    res = await fetch(`${BASE}${path}${qs ? `?${qs}` : ''}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Is it running?', 'NETWORK_ERROR');
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = data && data.error ? data.error : {};
    if (auth && res.status === 401) setSession(null);
    throw new ApiError(res.status, err.message || `Request failed (${res.status})`, err.code || 'HTTP_ERROR', err.details);
  }
  return data;
}

/* --------------------------------- API --------------------------------- */

export const api = {
  searchRestaurants: async (search) => (await request('/restaurants', { query: { search: search.trim() } })).restaurants,
  getRestaurant: async (id) => (await request(`/restaurants/${encodeURIComponent(id)}`)).restaurant,
  createBooking: async (payload) => (await request('/bookings', { method: 'POST', body: payload })).booking,
  getBooking: async (id) => (await request(`/bookings/${encodeURIComponent(id)}`)).booking,
  verifyPayment: (bookingId, provider, transactionId) =>
    request(`/bookings/${encodeURIComponent(bookingId)}/verify-payment`, { method: 'POST', body: { provider, transactionId } }),
  getTokenPass: async (code) => (await request(`/tokens/${encodeURIComponent(code)}`)).tokenPass,

  async ownerLogin(username, password) {
    const data = await request('/owner/login', { method: 'POST', body: { username: username.trim(), password } });
    const session = { token: data.token, username: data.owner.username, restaurantId: data.restaurant.id, restaurantName: data.restaurant.name };
    setSession(session);
    return session;
  },
  ownerSummary: async () => (await request('/owner/dashboard/summary', { auth: true })).summary,
  ownerBookings: async (filters) => (await request('/owner/bookings', { auth: true, query: filters })).bookings,
  updateBookingStatus: async (id, status) =>
    (await request(`/owner/bookings/${encodeURIComponent(id)}/status`, { method: 'PATCH', auth: true, body: { status } })).booking,
};
