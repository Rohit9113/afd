"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { callApi } from "@/lib/api";
import { clearLocalSession, getSession, getSessionRaw, subscribeSession, updateSession, type SessionUser } from "@/data/users";

// Ye sirf "browser ready hai ya nahi" check karne ke liye hai
const noopSubscribe = () => () => {};

/**
 * Kaun login hai?
 * - user  : login hai to user ka data, warna null
 * - ready : browser se check hone ke baad true (isse pehle spinner dikhana chahiye)
 *
 * Login ya logout hote hi ye apne aap update ho jata hai.
 */
export function useAuth() {
  const raw = useSyncExternalStore(subscribeSession, getSessionRaw, () => null);
  const ready = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );

  const user = useMemo<SessionUser | null>(() => {
    if (!raw) return null;
    try {
      return JSON.parse(raw) as SessionUser;
    } catch {
      return null;
    }
  }, [raw]);

  return { user, ready };
}

/**
 * Protected page ke liye (profile, cart).
 * Login nahi hai to /login par bhej deta hai, aur login ke baad wapas isi page par laata hai.
 *
 * Use: const { user, ready } = useRequireAuth("/cart");
 * enabled = false switches the redirect off (for example while the customer is logging out on purpose).
 */
export function useRequireAuth(next: string, enabled = true) {
  const router = useRouter();
  const { user, ready } = useAuth();

  useEffect(() => {
    if (enabled && ready && !user) {
      router.replace(`/login?next=${encodeURIComponent(next)}`);
    }
  }, [enabled, ready, user, next, router]);

  return { user, ready };
}

/**
 * Checks with the server that the saved login is still good. Put it ONCE in the Header (it is on every page).
 * - Token no longer valid (logged in on another device, blocked, expired, logged out) -> the browser logs out.
 * - Name / phone changed elsewhere -> the saved copy is refreshed.
 * - No internet -> nothing happens, the customer stays logged in.
 * It runs when the page opens and again when the customer comes back to the tab (at most once a minute).
 */
export function useSessionCheck() {
  const { user, ready } = useAuth();
  const token = user?.token;
  const loggedIn = !!user;

  useEffect(() => {
    if (!ready || !loggedIn) return;
    if (!token) {
      clearLocalSession(); // an old session from before real login: it has no token, so it cannot be used
      return;
    }

    let stopped = false;
    let lastCheck = 0;
    const check = async () => {
      lastCheck = Date.now();
      const res = await callApi<{ user: { name: string; email: string; phone: string } }>("/api/users/me", { token });
      if (stopped) return;
      if (res.ok) updateSession({ name: res.data.user.name, email: res.data.user.email, phone: res.data.user.phone });
      else if (res.status === 401 && getSession()?.token === token) clearLocalSession(); // only if this is still the same login
    };

    check();
    const onBack = () => {
      if (document.visibilityState === "visible" && Date.now() - lastCheck > 60_000) check();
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