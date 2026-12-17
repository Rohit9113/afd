// * FILE PATH: data/admin.ts

import { callApi, type ApiResult } from "@/lib/api";

/* ---------- Types ---------- */
export type AdminRole = "SuperAdmin" | "Manager";

export type AdminSession = {
  id: string;
  name: string;
  email: string;
  role: AdminRole | string;
  token: string;
};

export type AdminAuthResult =
  | { ok: true; admin: AdminSession }
  | { ok: false; error: string };

export type AdminActionResult =
  | { ok: true }
  | { ok: false; error: string; fields?: Record<string, string> };

/* ---------- Storage helpers (SSR safe) ---------- */
const SESSION_KEY = "admin_session";
const SESSION_EVENT = "admin-auth-change";

function store(kind: "local" | "session"): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

function notify() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(SESSION_EVENT));
}

function clearSession() {
  try {
    store("local")?.removeItem(SESSION_KEY);
    store("session")?.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
}

/* ---------- Session read (hook ke liye raw string) ---------- */
export function getAdminSessionRaw(): string | null {
  try {
    return store("local")?.getItem(SESSION_KEY) ?? store("session")?.getItem(SESSION_KEY) ?? null;
  } catch {
    return null;
  }
}

export function getAdminSession(): AdminSession | null {
  const raw = getAdminSessionRaw();
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AdminSession;
  } catch {
    return null;
  }
}

// Login/logout par callback chalao (hook isi se sunta hai)
export function subscribeAdminSession(callback: () => void) {
  window.addEventListener(SESSION_EVENT, callback);
  window.addEventListener("storage", callback); // dusre tab me login/logout
  return () => {
    window.removeEventListener(SESSION_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

/* ---------- Login (real API: POST /api/admin/login) ---------- */
export async function loginAdmin(email: string, password: string): Promise<AdminAuthResult> {
  const res = await callApi<{
    token: string;
    role: string;
    admin: { id: string; name: string; email: string };
  }>("/api/admin/login", {
    method: "POST",
    body: { email: email.trim(), password },
  });
  if (!res.ok) return { ok: false, error: res.error };

  return {
    ok: true,
    admin: {
      id: res.data.admin.id,
      name: res.data.admin.name,
      email: res.data.admin.email,
      role: res.data.role,
      token: res.data.token,
    },
  };
}

export function saveAdminSession(admin: AdminSession) {
  clearSession();
  try {
    store("local")?.setItem(SESSION_KEY, JSON.stringify(admin));
  } catch {
    /* storage full or blocked: ignore */
  }
  notify();
}

/** Sirf is browser se login hatata hai (server ko nahi batata). Jab server bole "token ab valid nahi". */
export function clearAdminLocalSession() {
  clearSession();
  notify();
}

/** Saved login ka naam/email/role badalta hai (token wahi rehta hai). */
export function updateAdminSession(patch: Partial<Omit<AdminSession, "id" | "token">>) {
  const current = getAdminSession();
  if (!current) return;
  const next = { ...current, ...patch };
  if (next.name === current.name && next.email === current.email && next.role === current.role) return;
  try {
    store("local")?.setItem(SESSION_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  notify();
}

/** Real logout: browser turant bhool jata hai, phir server ko bataya jata hai (token sab jagah dead). */
export function logoutAdmin() {
  const token = getAdminSession()?.token;
  clearAdminLocalSession();
  if (token) void callApi("/api/admin/logout", { method: "POST", token });
}

/* ---------- Har admin API call yahin se ----------
 * Token apne aap lagta hai. Server 401 bole (token purana, dusri jagah login, admin disabled)
 * to browser se login hat jata hai aur AdminShell /admin/login par bhej deta hai.
 *
 *   const res = await adminApi<{ products: unknown[] }>("/api/admin/products?limit=50");
 *   if (!res.ok) { ...res.error, res.status, res.data?.fields }
 */
export async function adminApi<T = Record<string, unknown>>(
  path: string,
  options: { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; body?: unknown } = {},
): Promise<ApiResult<T>> {
  const token = getAdminSession()?.token;
  if (!token) {
    return { ok: false, status: 401, data: null, error: "Your login has expired. Please log in again." };
  }
  const res = await callApi<T>(path, { ...options, token });
  if (!res.ok && res.status === 401 && getAdminSession()?.token === token) {
    clearAdminLocalSession(); // sirf tab, jab ye abhi bhi wahi login ho
  }
  return res;
}

/* ---------- Password badalna (PATCH /api/admin/password) ----------
 * Server NAYA token deta hai aur purana band ho jata hai, isliye naya token yahin save hota hai.
 */
export async function changeAdminPassword(currentPassword: string, newPassword: string): Promise<AdminActionResult> {
  const res = await adminApi<{ token: string }>("/api/admin/password", {
    method: "PATCH",
    body: { currentPassword, newPassword },
  });
  if (!res.ok) return { ok: false, error: res.error, fields: res.data?.fields };

  const current = getAdminSession();
  if (current && res.data.token) saveAdminSession({ ...current, token: res.data.token });
  return { ok: true };
}