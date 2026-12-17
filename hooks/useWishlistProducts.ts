// FILE PATH: hooks/useWishlistProducts.ts
"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useAuth } from "@/hooks/useAuth";
import { dropFromWishlistCache } from "@/hooks/useWishlist";
import { assetUrl, callApi } from "@/lib/api";
import type { Product } from "@/data/products";

/* ---------- Server product -> Product ---------- */
const rec = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" ? (v as Record<string, unknown>) : {};
const str = (v: unknown, d = "") => (typeof v === "string" ? v : typeof v === "number" ? String(v) : d);
const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

function toProduct(raw: unknown): Product {
  const r = rec(raw);
  const price = num(r.price);
  const old = num(r.oldPrice ?? r.mrp);
  const image = str(r.image);
  const inStock = r.inStock !== undefined ? !!r.inStock : r.stock !== undefined ? num(r.stock) > 0 : true;

  return {
    id: str(r.id ?? r._id),
    name: str(r.name),
    badge: str(r.badge) || undefined,
    rating: num(r.rating),
    size: str(r.size),
    price,
    oldPrice: old > price ? old : undefined,
    image: image ? assetUrl(image) : undefined,
    emoji: str(r.emoji, "🛍️"),
    color: str(r.color, "bg-green-50"),
    inStock,
    lowStock: !!r.lowStock,
  };
}

/* ---------- Shared store ---------- */
type LoadStatus = "loading" | "ready" | "error";
type Snap = { key: string | null; status: LoadStatus; products: Product[]; max: number; error: string };

const LOADING: Snap = { key: null, status: "loading", products: [], max: 0, error: "" };
let snap: Snap = LOADING;
let inflight: string | null = null;
const listeners = new Set<() => void>();

function emit(next: Snap) {
  snap = next;
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

async function load(token: string) {
  if (inflight === token) return;
  inflight = token;
  if (snap.key !== token) emit({ key: token, status: "loading", products: [], max: 0, error: "" });

  const res = await callApi<{ products?: unknown[]; max?: number }>("/api/users/wishlist", { token });
  inflight = null;
  if (snap.key !== token) return;

  if (res.ok) {
    emit({
      key: token,
      status: "ready",
      products: Array.isArray(res.data?.products) ? res.data.products.map(toProduct) : [],
      max: num(res.data?.max),
      error: "",
    });
  } else {
    emit({ ...snap, status: snap.status === "ready" ? "ready" : "error", error: res.error || "Could not load your wishlist." });
  }
}

/**
 * Wishlist page ke liye saved products.
 *   const { status, products, max, error, reload, remove } = useWishlistProducts();
 */
export function useWishlistProducts() {
  const { user } = useAuth();
  const token = user?.token ?? null;

  const s = useSyncExternalStore(subscribe, () => snap, () => LOADING);
  const mine = token && s.key === token ? s : LOADING;

  useEffect(() => {
    if (token) void load(token);
  }, [token]);

  const reload = () => {
    if (token) void load(token);
  };

  // DELETE /api/users/wishlist/:productId (turant hatao, fail hua to wapas)
  const remove = async (id: string): Promise<{ ok: boolean; error?: string }> => {
    if (!token) return { ok: false, error: "Please log in again." };
    const before = snap;
    emit({ ...snap, products: snap.products.filter((p) => p.id !== id) });

    const res = await callApi(`/api/users/wishlist/${id}`, { method: "DELETE", token });
    if (res.ok) {
      dropFromWishlistCache(id); // baaki pages ke ❤️ bhi turant khaali
      return { ok: true };
    }

    if (snap.key === before.key) emit({ ...snap, products: before.products });
    return { ok: false, error: res.error || "Could not remove the product." };
  };

  return {
    status: (token ? mine.status : "ready") as LoadStatus,
    products: token ? mine.products : [],
    max: mine.max,
    error: mine.error,
    reload,
    remove,
  };
}