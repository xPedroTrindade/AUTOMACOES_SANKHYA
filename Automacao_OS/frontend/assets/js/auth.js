const API_BASE = "http://localhost:8000";
const AUTH_STORAGE_KEY = "ella_os_auth";
const inflightGetRequests = new Map();
let redirectingToLogin = false;
let sessionValidationPromise = null;
let sessionValidated = false;
let sessionRefreshPromise = null;

function getAuthState() {
  try {
    return JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || "null");
  } catch {
    return null;
  }
}

function setAuthState(state) {
  redirectingToLogin = false;
  sessionValidated = false;
  sessionValidationPromise = null;
  sessionRefreshPromise = null;
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(state));
}

function clearAuthState() {
  sessionValidated = false;
  sessionValidationPromise = null;
  sessionRefreshPromise = null;
  localStorage.removeItem(AUTH_STORAGE_KEY);
}

function getAuthToken() {
  return getAuthState()?.token || null;
}

function getRefreshToken() {
  return getAuthState()?.refreshToken || null;
}

function getCurrentUser() {
  return getAuthState()?.user || null;
}

function resolveApiUrl(pathOrUrl) {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return `${API_BASE}${pathOrUrl}`;
}

function redirectToLogin() {
  if (redirectingToLogin) return;
  redirectingToLogin = true;
  const loginPath = window.ELLA_AUTH?.loginPath || "index.html";
  window.location.href = loginPath;
}

function handleUnauthorized() {
  clearAuthState();
  sessionValidated = false;
  sessionValidationPromise = null;
  redirectToLogin();
}

function isRefreshableRequest(pathOrUrl, options = {}) {
  if (options.skipAuthRefresh) return false;

  const url = resolveApiUrl(pathOrUrl);
  return !/\/auth\/(login|register|refresh)\b/i.test(url);
}

function buildAuthStateFromResponse(data) {
  return {
    token: data.token,
    refreshToken: data.refresh_token || null,
    expiresAt: data.expires_at || null,
    user: data.user,
  };
}

async function refreshSession() {
  if (sessionRefreshPromise) {
    return sessionRefreshPromise;
  }

  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    throw new Error("Refresh token ausente.");
  }

  sessionRefreshPromise = fetch(resolveApiUrl("/auth/refresh"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ refresh_token: refreshToken }),
  })
    .then(async (response) => {
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.detail || "Nao foi possivel renovar a sessao.");
      }

      const nextState = buildAuthStateFromResponse(data);
      setAuthState(nextState);
      sessionValidated = true;
      return nextState;
    })
    .finally(() => {
      sessionRefreshPromise = null;
    });

  return sessionRefreshPromise;
}

async function apiFetch(pathOrUrl, options = {}) {
  const { skipAuthRefresh = false, ...requestOptions } = options;
  const method = String(requestOptions.method || "GET").toUpperCase();
  const requestUrl = resolveApiUrl(pathOrUrl);
  const requestKey = method === "GET" && !requestOptions.body
    ? `${requestUrl}::${getAuthToken() || "anon"}`
    : null;

  if (requestKey && inflightGetRequests.has(requestKey)) {
    const cachedResponse = await inflightGetRequests.get(requestKey);
    return cachedResponse.clone();
  }

  const executeRequest = async (tokenOverride) => {
    const headers = new Headers(requestOptions.headers || {});
    const activeToken = tokenOverride || getAuthToken();

    if (activeToken) {
      headers.set("Authorization", `Bearer ${activeToken}`);
    }

    return fetch(requestUrl, {
      ...requestOptions,
      method,
      headers,
    });
  };

  const requestPromise = executeRequest();

  if (requestKey) {
    inflightGetRequests.set(
      requestKey,
      requestPromise
        .then(response => response.clone())
        .finally(() => inflightGetRequests.delete(requestKey))
    );
  }

  let response = await requestPromise;

  if (response.status === 401 && getAuthToken() && isRefreshableRequest(pathOrUrl, { skipAuthRefresh })) {
    try {
      await refreshSession();
      response = await executeRequest(getAuthToken());
    } catch {
      handleUnauthorized();
      throw new Error("Sessao expirada. Faca login novamente.");
    }
  }

  if (response.status === 401) {
    handleUnauthorized();
    throw new Error("Sessao expirada. Faca login novamente.");
  }

  return response;
}

function injectLogoutWidget() {
  if (document.getElementById("ellaAuthWidget")) return;

  const user = getCurrentUser();
  if (!user) return;
  const sidebarSlot = document.getElementById("ellaAuthSidebarSlot");

  const widget = document.createElement("div");
  widget.id = "ellaAuthWidget";
  if (sidebarSlot) {
    widget.style.cssText = [
      "display:flex",
      "align-items:center",
      "justify-content:space-between",
      "gap:10px",
      "padding:10px 12px",
      "margin-top:12px",
      "border-radius:14px",
      "background:#f7faf8",
      "border:1px solid #d6e5da",
      "font-family:'DM Sans',sans-serif",
      "font-size:12px",
      "color:#183024"
    ].join(";");

    widget.innerHTML = `
      <span style="display:block;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;">${user.name || user.email}</span>
      <button id="ellaLogoutBtn" style="border:none;background:#1b5e20;color:#fff;padding:6px 10px;border-radius:999px;cursor:pointer;font-size:12px;flex-shrink:0;">Sair</button>
    `;

    sidebarSlot.appendChild(widget);
  } else {
    widget.style.cssText = [
      "position:fixed",
      "top:14px",
      "right:14px",
      "z-index:9999",
      "display:flex",
      "align-items:center",
      "gap:8px",
      "padding:8px 10px",
      "border-radius:999px",
      "background:#ffffff",
      "border:1px solid rgba(0,0,0,0.08)",
      "box-shadow:0 8px 24px rgba(0,0,0,0.08)",
      "font-family:'DM Sans',sans-serif",
      "font-size:12px",
      "color:#1f2937"
    ].join(";");

    widget.innerHTML = `
      <span>${user.name || user.email}</span>
      <button id="ellaLogoutBtn" style="border:none;background:#1b5e20;color:#fff;padding:6px 10px;border-radius:999px;cursor:pointer;font-size:12px;">Sair</button>
    `;

    document.body.appendChild(widget);
  }

  document.getElementById("ellaLogoutBtn").addEventListener("click", () => logoutUser());
}

function requireProtectedPage(loginPath = "index.html") {
  window.ELLA_AUTH.loginPath = loginPath;

  if (!getAuthToken()) {
    redirectToLogin();
    return false;
  }

  ensureSession()
    .then(() => {
      const mount = () => injectLogoutWidget();
      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", mount, { once: true });
      } else {
        mount();
      }
    })
    .catch(() => { });

  return true;
}

async function fetchCurrentUser() {
  const response = await apiFetch("/auth/me");
  if (!response.ok) {
    throw new Error("Nao foi possivel validar a sessao.");
  }

  const data = await response.json();
  const state = getAuthState();
  if (state?.token) {
    setAuthState({
      token: state.token,
      refreshToken: state.refreshToken || null,
      expiresAt: state.expiresAt || null,
      user: data.user,
    });
  }
  return data.user;
}

async function ensureSession() {
  if (!getAuthToken()) {
    handleUnauthorized();
    throw new Error("Sessao ausente.");
  }

  if (sessionValidated) {
    return getCurrentUser();
  }

  if (sessionValidationPromise) {
    return sessionValidationPromise;
  }

  sessionValidationPromise = fetchCurrentUser()
    .then(user => {
      sessionValidated = true;
      return user;
    })
    .catch(err => {
      handleUnauthorized();
      throw err;
    })
    .finally(() => {
      sessionValidationPromise = null;
    });

  return sessionValidationPromise;
}

async function logoutUser() {
  try {
    const token = getAuthToken();
    const refreshToken = getRefreshToken();
    if (token || refreshToken) {
      await apiFetch("/auth/logout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ refresh_token: refreshToken }),
        skipAuthRefresh: true,
      });
    }
  } catch (err) {
    console.warn(err);
  } finally {
    clearAuthState();
    sessionValidated = false;
    sessionValidationPromise = null;
    redirectToLogin();
  }
}

window.ELLA_AUTH = {
  API_BASE,
  loginPath: "index.html",
  apiFetch,
  buildAuthStateFromResponse,
  clearAuthState,
  ensureSession,
  fetchCurrentUser,
  getAuthState,
  getAuthToken,
  getCurrentUser,
  getRefreshToken,
  isRedirectingToLogin: () => redirectingToLogin,
  logoutUser,
  refreshSession,
  requireProtectedPage,
  setAuthState,
};
