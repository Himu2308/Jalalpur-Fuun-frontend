// Simple localStorage-backed session helpers. Called from client components only.

function getUserToken() {
  return localStorage.getItem('userToken');
}
function setUserSession(token, user) {
  localStorage.setItem('userToken', token);
  localStorage.setItem('user', JSON.stringify(user));
}
function getUser() {
  const raw = localStorage.getItem('user');
  return raw ? JSON.parse(raw) : null;
}
function clearUserSession() {
  localStorage.removeItem('userToken');
  localStorage.removeItem('user');
}

function getWorkerToken() {
  return localStorage.getItem('workerToken');
}
function setWorkerSession(token, worker) {
  localStorage.setItem('workerToken', token);
  localStorage.setItem('worker', JSON.stringify(worker));
}
function getWorker() {
  const raw = localStorage.getItem('worker');
  return raw ? JSON.parse(raw) : null;
}
function clearWorkerSession() {
  localStorage.removeItem('workerToken');
  localStorage.removeItem('worker');
}

// Admin has no individual identity, just a shared-password session token.
function getAdminToken() {
  return localStorage.getItem('adminToken');
}
function setAdminSession(token) {
  localStorage.setItem('adminToken', token);
}
function clearAdminSession() {
  localStorage.removeItem('adminToken');
}

// ---------- Expired / revoked sessions ----------
// Called by apiFetch when the server rejects a token with 401. Works out whose token it was
// (customer, staff or admin), clears only that session and sends them to the right login screen.
const EXPIRED_FLAG = 'sessionExpired';
let redirecting = false;

function handleExpiredSession(token) {
  if (typeof window === 'undefined' || !token || redirecting) return;

  let kind = null;
  if (token === getAdminToken()) {
    clearAdminSession();
    kind = 'admin';
  } else if (token === getWorkerToken()) {
    clearWorkerSession();
    kind = 'staff';
  } else if (token === getUserToken()) {
    clearUserSession();
    kind = 'user';
  }
  if (!kind) return; // an old token that's no longer saved; nothing to log out

  redirecting = true;
  try {
    sessionStorage.setItem(EXPIRED_FLAG, kind);
  } catch {
    // storage unavailable: the login screen just won't show the message
  }

  const path = window.location.pathname;
  if (kind === 'admin') {
    // The admin layout shows its login form on whatever /admin page you were on.
    window.location.href = path.startsWith('/admin') ? path : '/admin';
  } else if (kind === 'staff') {
    window.location.href = '/staff/login';
  } else {
    // The home page is public: just show it logged out. Other customer pages need a login.
    window.location.href = path === '/' ? '/' : '/login';
  }
}

// Returns true once (then forgets) if the user was just logged out because their session expired.
function takeSessionExpiredNotice(kind) {
  try {
    if (sessionStorage.getItem(EXPIRED_FLAG) !== kind) return false;
    sessionStorage.removeItem(EXPIRED_FLAG);
    return true;
  } catch {
    return false;
  }
}

export {
  handleExpiredSession,
  takeSessionExpiredNotice,
  getUserToken,
  setUserSession,
  getUser,
  clearUserSession,
  getWorkerToken,
  setWorkerSession,
  getWorker,
  clearWorkerSession,
  getAdminToken,
  setAdminSession,
  clearAdminSession,
};
