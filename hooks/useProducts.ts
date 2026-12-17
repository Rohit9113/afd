// FILE PATH: hooks/useProducts.ts
"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { Product } from "@/data/products";
import { assetUrl, callApi } from "@/lib/api";
/**
 * Products for the website pages (public API, no login): GET /api/products
 *
 *   const { status, products } = useProducts({ sort: "rating", limit: 12 });
 *   status: "loading" | "ready" | "error"
 *
 * Every different query is remembered, so coming back to a page shows the products at once
 * and refreshes them quietly if they are older than a minute. Hidden products never come from the server.
 */

export type ProductQuery = {
  sort?: "newest" | "price_asc" | "price_desc" | "rating" | "name";
  limit?: number; // 1 to 60
  category?: string; // product type slug or id, "all" for everything
  q?: string; // search in the name
  inStock?: boolean;
};

// What GET /api/products sends for each product
type ApiProduct = {
  id: string;
  name: string;
  size: string;
  price: number;
  oldPrice: number | null;
  image: string;
  emoji: string;
  color: string;
  badge: string;
  rating: number;
  inStock: boolean;
  lowStock: boolean;
  category: { id: string } | null;
};

type Entry = { status: "loading" | "ready" | "error"; products: Product[]; at: number };

const LOADING: Entry = { status: "loading", products: [], at: 0 }; // also the server-render snapshot
const MAX_AGE_MS = 60_000;

const cache = new Map<string, Entry>();
const inflight = new Set<string>();
const listeners = new Set<() => void>();

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The shape the existing cards use. The server never sends the exact stock number, only in / out / low. */
export function toProduct(p: ApiProduct): Product {
  return {
    id: p.id,
    name: p.name,
    badge: p.badge || undefined,
    rating: p.rating,
    size: p.size,
    price: p.price,
    oldPrice: p.oldPrice ?? undefined,
    image: assetUrl(p.image),
    emoji: p.emoji,
    color: p.color,
    category: p.category?.id,
    inStock: p.inStock,
    lowStock: p.lowStock,
  };
}

function queryString(q: ProductQuery): string {
  const params = new URLSearchParams();
  if (q.sort) params.set("sort", q.sort);
  if (q.limit) params.set("limit", String(q.limit));
  if (q.category) params.set("category", q.category);
  if (q.q) params.set("q", q.q);
  if (q.inStock) params.set("inStock", "true");
  return params.toString();
}

async function load(qs: string) {
  if (inflight.has(qs)) return;
  const have = cache.get(qs);
  if (have?.status === "ready" && Date.now() - have.at < MAX_AGE_MS) return;
  inflight.add(qs);
  const res = await callApi<{ products: ApiProduct[] }>(`/api/products${qs ? `?${qs}` : ""}`);
  inflight.delete(qs);
  if (res.ok) cache.set(qs, { status: "ready", products: res.data.products.map(toProduct), at: Date.now() });
  else if (have?.status !== "ready") cache.set(qs, { status: "error", products: [], at: Date.now() }); // a failed refresh keeps the old products
  listeners.forEach((l) => l());
}

export function useProducts(query: ProductQuery = {}): { status: Entry["status"]; products: Product[] } {
  const qs = queryString(query);
  useEffect(() => {
    void load(qs);
  }, [qs]);
  const entry = useSyncExternalStore(subscribe, () => cache.get(qs) ?? LOADING, () => LOADING);
  return { status: entry.status, products: entry.products };
}