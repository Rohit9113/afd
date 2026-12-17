// FILE PATH: hooks/useWishlist.ts
"use client";

import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { callApi } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";

/**
 * The customer's wishlist (saved products), kept on the server for the logged-in customer.
 *
 *   const { has, toggle, count, status } = useWishlist();
 *   has(product.id)            -> true if the heart should be red
 *   await toggle(product.id)   -> { ok: true, liked } or { ok: false, error }
 *
 * All the heart buttons on a page share this one list and ONE request (GET /api/users/wishlist).
 * Tapping a heart changes it on screen at once; if the server says no, it goes back and the reason is returned.
 * A guest (not logged in) has no wishlist: the component sends them to the login page instead.
 */

type State = { userId: string | null; status: "idle" | "loading" | "ready" | "error"; ids: string[]; loadedAt: number };

const EMPTY: State = { userId: null, status: "idle", ids: [], loadedAt: 0 }; // also the server-render snapshot
const MAX_AGE_MS = 60_000;

let state: State = EMPTY;
let inflight = false;
const pending = new Set<string>(); // products whose save / remove is still running
const listeners = new Set<() => void>();

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const set = (next: State) => {
  state = next;
  listeners.forEach((l) => l());
};

/** The wishlist PAGE removed a product: every heart on other pages turns empty at once. */
export function dropFromWishlistCache(productId: string) {
  if (!state.ids.includes(productId)) return;
  set({ ...state, ids: state.ids.filter((x) => x !== productId) });
}

async function load(userId: string, token: string) {
  if (inflight) return;
  if (state.userId === userId && state.status === "ready" && Date.now() - state.loadedAt < MAX_AGE_MS) return;
  inflight = true;
  if (state.userId !== userId) set({ userId, status: "loading", ids: [], loadedAt: 0 }); // another customer logged in here
  const res = await callApi<{ productIds: string[] }>("/api/users/wishlist", { token });
  inflight = false;
  if (state.userId !== userId) return; // logged out (or switched) while waiting
  if (res.ok) {
    // A tap that is still being saved wins over this older answer
    if (pending.size === 0) set({ userId, status: "ready", ids: res.data.productIds, loadedAt: Date.now() });
    else set({ ...state, status: "ready", loadedAt: Date.now() });
  } else {
    set({ ...state, status: state.status === "ready" ? "ready" : "error" });
  }
}

export type ToggleResult = { ok: true; liked: boolean } | { ok: false; error: string };

export function useWishlist() {
  const { user } = useAuth();
  const snap = useSyncExternalStore(subscribe, () => state, () => EMPTY);
  const userId = user?.id ?? null;
  const token = user?.token ?? "";

  useEffect(() => {
    if (!userId) {
      if (state.userId) set(EMPTY); // logged out: forget the list
      return;
    }
    if (token) void load(userId, token);
  }, [userId, token]);

  const mine = snap.userId === userId && userId !== null; // the list belongs to the customer who is logged in now
  const ids = useMemo(() => (mine ? snap.ids : []), [mine, snap.ids]);

  const has = useCallback((productId: string) => ids.includes(productId), [ids]);

  const toggle = useCallback(
    async (productId: string): Promise<ToggleResult> => {
      if (!userId || !token) return { ok: false, error: "Please log in to use your wishlist." };
      if (pending.has(productId)) return { ok: false, error: "" }; // still saving the last tap: ignore this one

      const wasLiked = state.ids.includes(productId);
      pending.add(productId);
      set({ ...state, userId, ids: wasLiked ? state.ids.filter((x) => x !== productId) : [productId, ...state.ids] }); // show it at once

      const res = wasLiked
        ? await callApi(`/api/users/wishlist/${productId}`, { method: "DELETE", token })
        : await callApi("/api/users/wishlist", { method: "POST", body: { productId }, token });
      pending.delete(productId);

      if (!res.ok) {
        // Put only this heart back the way it was
        set({ ...state, ids: wasLiked ? [productId, ...state.ids.filter((x) => x !== productId)] : state.ids.filter((x) => x !== productId) });
        return { ok: false, error: res.status === 401 ? "Please log in again to use your wishlist." : res.error };
      }
      return { ok: true, liked: !wasLiked };
    },
    [userId, token]
  );

  return { has, toggle, count: ids.length, status: mine ? snap.status : ("idle" as const) };
}