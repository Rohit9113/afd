// FILE PATH: hooks/useAboutContent.ts
"use client";

import { useEffect, useSyncExternalStore } from "react";
import { callApi } from "@/lib/api";

/**
 * About page ka content jo admin control karta hai: GET /api/pages/about (login nahi chahiye).
 *   const { status, data } = useAboutContent();   // status: "loading" | "ready" | "error"
 * Ek hi request sab share karte hain. Wapas aane par saved copy turant dikhti hai aur
 * ek minute se purani ho to chupchaap refresh hoti hai.
 */

export type AboutData = { title: string; story: string; values: { emoji: string; title: string; text: string }[] };
type State = { status: "loading" | "ready" | "error"; data: AboutData | null };

const LOADING: State = { status: "loading", data: null }; // server-render snapshot bhi yahi
const MAX_AGE_MS = 60_000;

let state: State = LOADING;
let loadedAt = 0;
let inflight = false;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

async function load() {
  if (inflight) return;
  if (state.status === "ready" && Date.now() - loadedAt < MAX_AGE_MS) return;
  inflight = true;
  const res = await callApi<{ about: AboutData }>("/api/pages/about");
  inflight = false;
  if (res.ok && res.data.about) {
    state = { status: "ready", data: { ...res.data.about, values: res.data.about.values ?? [] } };
    loadedAt = Date.now();
  } else if (state.status !== "ready") {
    state = { status: "error", data: null }; // fail refresh purana content kabhi nahi mitata
  }
  emit();
}

/** Admin ne abhi save kiya: customer page par turant naya content dikhe */
export function updateAboutCache(data: AboutData) {
  state = { status: "ready", data };
  loadedAt = Date.now();
  emit();
}

/** "Try again" button ke liye */
export function reloadAbout() {
  if (state.status === "error") state = LOADING;
  loadedAt = 0;
  emit();
  void load();
}

export function useAboutContent(): State {
  useEffect(() => {
    void load();
  }, []);
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => LOADING,
  );
}