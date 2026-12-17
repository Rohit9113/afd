// FILE PATH: hooks/useContactInfo.ts
"use client";

import { useEffect, useSyncExternalStore } from "react";
import { callApi } from "@/lib/api";

/**
 * Contact page ki details jo admin control karta hai: GET /api/pages/contact (login nahi chahiye).
 *   const { status, data } = useContactInfo();   // status: "loading" | "ready" | "error"
 * Ek hi request sab share karte hain; ek minute se purani copy chupchaap refresh hoti hai.
 */

export type ContactData = { email: string; phone: string; whatsapp: string; address: string; hours: string; intro: string };
type State = { status: "loading" | "ready" | "error"; data: ContactData | null };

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
  const res = await callApi<{ contact: ContactData }>("/api/pages/contact");
  inflight = false;
  if (res.ok && res.data.contact) {
    state = { status: "ready", data: res.data.contact };
    loadedAt = Date.now();
  } else if (state.status !== "ready") {
    state = { status: "error", data: null }; // fail refresh purana content kabhi nahi mitata
  }
  emit();
}

/** Admin ne abhi save kiya: customer page par turant naya content dikhe */
export function updateContactCache(data: ContactData) {
  state = { status: "ready", data };
  loadedAt = Date.now();
  emit();
}

/** "Try again" button ke liye */
export function reloadContact() {
  if (state.status === "error") state = LOADING;
  loadedAt = 0;
  emit();
  void load();
}

export function useContactInfo(): State {
  useEffect(() => {
    void load();
  }, []);
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => LOADING,
  );
}