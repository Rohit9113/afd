// FILE PATH: hooks/useCategories.ts
"use client";

import { useEffect, useSyncExternalStore } from "react";
import { assetUrl, callApi } from "@/lib/api";

/**
 * Product types (Ghee, Oil, Atta ...) from the public API: GET /api/categories (no login).
 * All components that use this hook share ONE request. Coming back to a page shows the saved copy at once
 * and refreshes it quietly if it is older than a minute.
 *
 *   const { status, categories } = useCategories();   // status: "loading" | "ready" | "error"
 */

export type ShopCategory = {
  id: string;
  name: string;
  slug: string;
  href: string; // where a click goes, e.g. "/collections/ghee"
  emoji: string;
  image: string; // "" when the admin did not upload one
  productCount: number; // products visitors can buy in this type
};

type State = {
  status: "loading" | "ready" | "error";
  categories: ShopCategory[];
};

const LOADING: State = { status: "loading", categories: [] }; // also the server-render snapshot
const MAX_AGE_MS = 60_000;

let state: State = LOADING;
let loadedAt = 0;
let inflight = false;
const listeners = new Set<() => void>();

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

async function load() {
  if (inflight) return;
  if (state.status === "ready" && Date.now() - loadedAt < MAX_AGE_MS) return;
  inflight = true;
  const res = await callApi<{ categories: ShopCategory[] }>("/api/categories");
  inflight = false;
  if (res.ok) {
    state = {
      status: "ready",
      categories: (res.data.categories ?? []).map((c) => ({
        ...c,
        image: assetUrl(c.image) ?? "",
      })),
    };
    loadedAt = Date.now();
  } else if (state.status !== "ready") {
    state = { status: "error", categories: [] }; // a failed refresh never wipes what we already have
  }
  listeners.forEach((l) => l());
}

export function useCategories(): State {
  useEffect(() => {
    void load();
  }, []);
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => LOADING,
  );
}
