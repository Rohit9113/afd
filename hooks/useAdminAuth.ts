"use client";

/**
 * FILE PATH: hooks/useAdminAuth.ts
 *
 * Kaun admin login hai?
 * - admin        : login hai to admin ka data, warna null
 * - ready        : browser se check hone ke baad true (isse pehle spinner dikhana chahiye)
 * - isSuperAdmin : sirf SuperAdmin Managers ka page dekh sakta hai
 */

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { callApi } from "@/lib/api";
import {
  clearAdminLocalSession,
  getAdminSession,
  getAdminSessionRaw,
  subscribeAdminSession,
  updateAdminSession,
  type AdminSession,
} from "@/data/admin";

const noopSubscribe = () => () => {};

export function useAdminAuth() {
  const raw = useSyncExternalStore(subscribeAdminSession, getAdminSessionRaw, () => null);
  const ready = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );

  const admin = useMemo<AdminSession | null>(() => {
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AdminSession;
    } catch {
      return null;
    }
  }, [raw]);

  return { admin, ready, isSuperAdmin: admin?.role === "SuperAdmin" };
}

/**
 * Protected admin page ke liye.
 * Login nahi hai to /admin/login par bhej deta hai.
 */
export function useRequireAdmin() {
  const router = useRouter();
  const auth = useAdminAuth();

  useEffect(() => {
    if (auth.ready && !auth.admin) router.replace("/admin/login");
  }, [auth.ready, auth.admin, router]);

  return auth;
}

/**
 * Server se check karta hai ki saved admin login abhi bhi sahi hai. AdminShell me EK baar lagao.
 * - Token ab valid nahi (dusri jagah login, admin disabled, expire) -> browser logout, login page.
 * - Naam / role server par badla -> saved copy update.
 * - Internet band -> kuch nahi hota, admin login rehta hai.
 * Page khulte hi chalta hai, aur tab par wapas aane par (minute me ek baar).
 */
export function useAdminSessionCheck() {
  const { admin, ready } = useAdminAuth();
  const token = admin?.token;
  const loggedIn = !!admin;

  useEffect(() => {
    if (!ready || !loggedIn || !token) return;

    let stopped = false;
    let lastCheck = 0;
    const check = async () => {
      lastCheck = Date.now();
      const res = await callApi<{ admin: { name: string; email: string; role: string } }>("/api/admin/me", { token });
      if (stopped) return;
      if (res.ok) {
        updateAdminSession({ name: res.data.admin.name, email: res.data.admin.email, role: res.data.admin.role });
      } else if (res.status === 401 && getAdminSession()?.token === token) {
        clearAdminLocalSession();
      }
    };

    void check();
    const onBack = () => {
      if (document.visibilityState === "visible" && Date.now() - lastCheck > 60_000) void check();
    };
    document.addEventListener("visibilitychange", onBack);
    window.addEventListener("focus", onBack);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", onBack);
      window.removeEventListener("focus", onBack);
    };
  }, [ready, loggedIn, token]);
}