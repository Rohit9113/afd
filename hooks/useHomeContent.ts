// FILE PATH: hooks/useHomeContent.ts
"use client";

import { useEffect, useSyncExternalStore } from "react";
import { callApi } from "@/lib/api";

/**
 * The home page content the admin controls (GET /api/home): announcement bar, experience cards, reviews.
 * AnnouncementBar, Experience and Testimonials all use this hook, but the browser makes only ONE request:
 * they share the same answer. Going back to the home page shows the saved copy at once and refreshes it
 * quietly if it is older than a minute.
 */

export type HomeAnnouncement = { id: string; text: string; href: string };
export type HomeExperience = { id: string; emoji: string; title: string; text: string };
export type HomeReview = { id: string; title: string; text: string; name: string; product: string };
export type HomeData = { announcements: HomeAnnouncement[]; experience: HomeExperience[]; reviews: HomeReview[] };

// "loading" = first request is still running, "error" = it failed and we have nothing to show
export type HomeState = { status: "loading" | "ready" | "error"; data: HomeData };

const EMPTY: HomeData = { announcements: [], experience: [], reviews: [] };
const LOADING: HomeState = { status: "loading", data: EMPTY }; // also the server-render snapshot
const MAX_AGE_MS = 60_000;

let state: HomeState = LOADING;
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
  const res = await callApi<HomeData>("/api/home");
  inflight = false;
  if (res.ok) {
    state = {
      status: "ready",
      data: {
        announcements: res.data.announcements ?? [],
        experience: res.data.experience ?? [],
        reviews: res.data.reviews ?? [],
      },
    };
    loadedAt = Date.now();
  } else if (state.status !== "ready") {
    state = { status: "error", data: EMPTY }; // a failed refresh never wipes content we already have
  }
  emit();
}

export function useHomeContent(): HomeState {
  useEffect(() => {
    void load();
  }, []);
  return useSyncExternalStore(subscribe, () => state, () => LOADING);
}