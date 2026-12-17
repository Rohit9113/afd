/**
 * FILE PATH: data/users.ts
 *
 * Customer accounts in the browser. Signup and login use the REAL API
 * (POST /api/users/signup, POST /api/users/login). The login token is saved with the user
 * and sent as "Authorization: Bearer <token>" on every logged-in request.
 */
import { callApi } from "@/lib/api";

/* ---------- Types ---------- */
// What is saved in the browser after login. "token" is the login token from the server.
export type SessionUser = {
  id: string;
  name: string;
  email: string;
  phone: string;
  token?: string;
};

export type AuthResult =
  | { ok: true; user: SessionUser }
  | { ok: false; error: string };

type AuthResponse = {
  token: string;
  user: { id: string; name: string; email: string; phone: string };
};

const toSession = (data: AuthResponse): SessionUser => ({
  id: data.user.id,
  name: data.user.name,
  email: data.user.email,
  phone: data.user.phone,
  token: data.token,
});

/* ---------- Password rules (signup me sab zaroori) ---------- */
export const PASSWORD_RULES = [
  {
    id: "length",
    label: "At least 8 characters",
    test: (p: string) => p.length >= 8,
  },
  {
    id: "upper",
    label: "One capital letter (A-Z)",
    test: (p: string) => /[A-Z]/.test(p),
  },
  {
    id: "lower",
    label: "One small letter (a-z)",
    test: (p: string) => /[a-z]/.test(p),
  },
  {
    id: "number",
    label: "One number (0-9)",
    test: (p: string) => /\d/.test(p),
  },
  {
    id: "special",
    label: "One special character (@ # $ !)",
    test: (p: string) => /[^A-Za-z0-9\s]/.test(p),
  },
];

export const passwordScore = (p: string) =>
  PASSWORD_RULES.filter((r) => r.test(p)).length;
export const isStrongPassword = (p: string) =>
  PASSWORD_RULES.every((r) => r.test(p));

/* ---------- Browser storage helpers (SSR safe) ---------- */
const SESSION_KEY = "demo_session";

function store(kind: "local" | "session"): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

function write(kind: "local" | "session", key: string, value: unknown) {
  try {
    store(kind)?.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full ya blocked: ignore */
  }
}

/* ---------- Signup (real API: POST /api/users/signup) ---------- */
export async function registerUser(input: {
  name: string;
  email: string;
  phone: string;
  password: string;
}): Promise<AuthResult> {
  const res = await callApi<AuthResponse>("/api/users/signup", {
    method: "POST",
    body: {
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      phone: input.phone,
      password: input.password,
      remember: true,
    },
  });
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, user: toSession(res.data) };
}

/* ---------- Login (real API: POST /api/users/login) ----------
 * "identifier" = email or 10-digit mobile number. The server works out which one it is.
 * remember = true -> token lasts 30 days, false -> 12 hours.
 */
export async function loginUser(
  identifier: string,
  password: string,
  remember: boolean,
): Promise<AuthResult> {
  const res = await callApi<AuthResponse>("/api/users/login", {
    method: "POST",
    body: { identifier, password, remember },
  });
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, user: toSession(res.data) };
}

/* ---------- Session ---------- */
const SESSION_EVENT = "auth-change";

// Login ya logout hote hi Header jaisi jagah apne aap update ho jati hain
function notify() {
  if (typeof window !== "undefined")
    window.dispatchEvent(new Event(SESSION_EVENT));
}

function clearSession() {
  try {
    store("local")?.removeItem(SESSION_KEY);
    store("session")?.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
}

export function saveSession(user: SessionUser, remember: boolean) {
  clearSession();
  // remember = true  -> localStorage (browser band karke bhi login rahega)
  // remember = false -> sessionStorage (tab band hote hi logout)
  write(remember ? "local" : "session", SESSION_KEY, user);
  notify();
}

/** Removes the login from THIS browser only (no server call). Used when the server says the token is no longer valid. */
export function clearLocalSession() {
  clearSession();
  notify();
}

/**
 * Real logout. The browser forgets the login at once, then the server is told so the token
 * stops working everywhere (even if somebody copied it). If the internet is down the browser
 * is still logged out; the token then simply expires on its own.
 */
export function logoutUser() {
  const token = getSession()?.token;
  clearLocalSession();
  if (token) void callApi("/api/users/logout", { method: "POST", token });
}

/** Changes name / phone / email of the saved login (keeps the token and the place it is stored). */
export function updateSession(
  patch: Partial<Omit<SessionUser, "id" | "token">>,
) {
  const current = getSession();
  if (!current) return;
  const next = { ...current, ...patch };
  if (
    next.name === current.name &&
    next.email === current.email &&
    next.phone === current.phone
  )
    return; // nothing changed
  write(isRemembered() ? "local" : "session", SESSION_KEY, next);
  notify();
}

/** True when the login is kept in localStorage ("Keep me logged in" was on). */
function isRemembered(): boolean {
  return !!store("local")?.getItem(SESSION_KEY);
}

/** Swaps the token of the saved login for a new one (keeps the user and the place it is stored). */
function setSessionToken(token: string) {
  const current = getSession();
  if (!current) return;
  write(isRemembered() ? "local" : "session", SESSION_KEY, {
    ...current,
    token,
  });
  notify();
}

/* ---------- Profile & password (real API, login needed) ---------- */
export type ActionResult =
  | { ok: true }
  | { ok: false; error: string; fields?: Record<string, string> };

const NOT_LOGGED_IN: ActionResult = {
  ok: false,
  error: "Your login has expired. Please log in again.",
};

/** PATCH /api/users/me. Send only what changed: { name?, phone? }. The email cannot be changed. */
export async function updateProfile(patch: {
  name?: string;
  phone?: string;
}): Promise<ActionResult> {
  const token = getSession()?.token;
  if (!token) return NOT_LOGGED_IN;

  const res = await callApi<{
    user: { name: string; email: string; phone: string };
  }>("/api/users/me", { method: "PATCH", body: patch, token });
  if (!res.ok) {
    if (res.status === 401) clearLocalSession(); // the login is no longer valid
    return { ok: false, error: res.error, fields: res.data?.fields };
  }
  updateSession({
    name: res.data.user.name,
    email: res.data.user.email,
    phone: res.data.user.phone,
  });
  return { ok: true };
}

/**
 * PATCH /api/users/password. On success the server returns a NEW token and the old one stops working,
 * so the new token is saved here at once (the customer stays logged in).
 */
export async function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<ActionResult> {
  const token = getSession()?.token;
  if (!token) return NOT_LOGGED_IN;

  const res = await callApi<{ token: string }>("/api/users/password", {
    method: "PATCH",
    body: { currentPassword, newPassword, remember: isRemembered() },
    token,
  });
  if (!res.ok) {
    if (res.status === 401) clearLocalSession();
    return { ok: false, error: res.error, fields: res.data?.fields };
  }
  setSessionToken(res.data.token);
  return { ok: true };
}

/* ---------- Forgot / reset password (real API, NO login needed) ---------- */

/**
 * POST /api/users/forgot-password. The server always gives the same answer, whether the email is registered
 * or not (so nobody can find out who has an account). If it is registered, a reset link is emailed.
 */
export async function requestPasswordReset(
  email: string,
): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const res = await callApi<{ message: string }>("/api/users/forgot-password", {
    method: "POST",
    body: { email: email.trim().toLowerCase() },
  });
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, message: res.data.message };
}

/** POST /api/users/reset-password. "token" is the secret from the link in the email. The link works once. */
export async function resetPassword(
  token: string,
  newPassword: string,
): Promise<ActionResult> {
  const res = await callApi("/api/users/reset-password", {
    method: "POST",
    body: { token, newPassword },
  });
  if (!res.ok) return { ok: false, error: res.error, fields: res.data?.fields };
  return { ok: true };
}

// Raw string (useAuth hook ke liye)
export function getSessionRaw(): string | null {
  try {
    return (
      store("local")?.getItem(SESSION_KEY) ??
      store("session")?.getItem(SESSION_KEY) ??
      null
    );
  } catch {
    return null;
  }
}

// Session badalne par callback chalao (hook isi se sunta hai)
export function subscribeSession(callback: () => void) {
  window.addEventListener(SESSION_EVENT, callback);
  window.addEventListener("storage", callback); // dusre tab me login/logout
  return () => {
    window.removeEventListener(SESSION_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

export function getSession(): SessionUser | null {
  const raw = getSessionRaw();
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SessionUser;
  } catch {
    return null;
  }
}
