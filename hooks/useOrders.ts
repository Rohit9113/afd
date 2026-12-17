// FILE PATH: hooks/useOrders.ts
"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useAuth } from "@/hooks/useAuth";
import { addToCart } from "@/data/cart";
import { assetUrl, callApi } from "@/lib/api";

/* ---------- Types ---------- */
export type OrderStatus = "placed" | "packed" | "shipped" | "out_for_delivery" | "delivered" | "cancelled";

export type OrderItem = {
  id: string; // product id
  name: string;
  size: string;
  price: number;
  qty: number;
  emoji: string;
  color: string;
  image?: string;
};

export type Order = {
  id: string; // database id (API calls ke liye)
  orderNumber: string; // customer ko dikhne wala number (ORD12345678)
  status: OrderStatus;
  stage: number; // tracker ka step (cancelled me -1)
  createdAt: number;
  cancelledAt?: number;
  items: OrderItem[];
  subtotal: number;
  shipping: number;
  total: number;
  payment: { method: string; label: string; paid: boolean; detail: string };
};

export const STAGES = [
  { status: "placed", label: "Order placed", short: "Placed" },
  { status: "packed", label: "Packed", short: "Packed" },
  { status: "shipped", label: "Shipped", short: "Shipped" },
  { status: "out_for_delivery", label: "Out for delivery", short: "Out for delivery" },
  { status: "delivered", label: "Delivered", short: "Delivered" },
] as const satisfies readonly { status: OrderStatus; label: string; short: string }[];

// Server ke saath same rule: cancel sirf shipping se pehle
export const CANCELLABLE: OrderStatus[] = ["placed", "packed"];

export const isActive = (s: OrderStatus) => s !== "delivered" && s !== "cancelled";

/* ---------- Server data -> Order ---------- */
const rec = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" ? (v as Record<string, unknown>) : {};
const str = (v: unknown, d = "") => (typeof v === "string" ? v : typeof v === "number" ? String(v) : d);
const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const time = (v: unknown) => {
  const t = typeof v === "number" ? v : Date.parse(str(v));
  return Number.isFinite(t) ? t : 0;
};

const METHOD_LABEL: Record<string, string> = {
  cod: "Cash on Delivery",
  upi: "UPI",
  card: "Card",
  netbanking: "Net Banking",
};

function toItem(raw: unknown): OrderItem {
  const r = rec(raw);
  const p = r.product;
  const id = p && typeof p === "object" ? str(rec(p).id ?? rec(p)._id) : str(p ?? r.productId ?? r.id);
  const image = str(r.image);
  return {
    id,
    name: str(r.name),
    size: str(r.size),
    price: num(r.price),
    qty: num(r.qty) || 1,
    emoji: str(r.emoji, "🛍️"),
    color: str(r.color, "bg-green-50"),
    image: image ? assetUrl(image) : undefined,
  };
}

export function toOrder(raw: unknown): Order {
  const r = rec(raw);
  const known = STAGES.map((s) => s.status) as string[];
  const s = str(r.status);
  const status: OrderStatus = s === "cancelled" ? "cancelled" : known.includes(s) ? (s as OrderStatus) : "placed";
  const stage = status === "cancelled" ? -1 : STAGES.findIndex((x) => x.status === status);

  const pay = rec(r.payment);
  const method = str(pay.method, "cod");
  const cancelledAt = time(r.cancelledAt);

  return {
    id: str(r.id ?? r._id),
    orderNumber: str(r.orderNumber ?? r.id ?? r._id),
    status,
    stage,
    createdAt: time(r.createdAt),
    cancelledAt: cancelledAt || undefined,
    items: Array.isArray(r.items) ? r.items.map(toItem) : [],
    subtotal: num(r.subtotal),
    shipping: num(r.shipping),
    total: num(r.total),
    payment: {
      method,
      label: METHOD_LABEL[method] ?? method.toUpperCase(),
      paid: !!pay.paid,
      detail: str(pay.detail),
    },
  };
}

/* ---------- Shared store (saare components ek hi data dekhte hain) ---------- */
type LoadStatus = "loading" | "ready" | "error";
type Snap = { key: string | null; status: LoadStatus; orders: Order[]; error: string };

const LOADING: Snap = { key: null, status: "loading", orders: [], error: "" };
let snap: Snap = LOADING;
let inflight: string | null = null;
let again = false; // refresh chal raha tha jab naya refresh manga gaya: ye khatam hote hi ek aur chalao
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
  if (inflight === token) {
    again = true;
    return;
  }
  inflight = token;
  if (snap.key !== token) emit({ key: token, status: "loading", orders: [], error: "" });

  const res = await callApi<{ orders?: unknown[] }>("/api/users/orders?limit=50", { token });
  inflight = null;
  const rerun = again;
  again = false;
  if (snap.key !== token) return; // beech me user badal gaya

  if (res.ok) {
    const orders = Array.isArray(res.data?.orders) ? res.data.orders.map(toOrder) : [];
    emit({ key: token, status: "ready", orders, error: "" });
  } else {
    // Refresh fail hua to purana data dikhta rehta hai
    emit({ ...snap, status: snap.status === "ready" ? "ready" : "error", error: res.error || "Could not load orders." });
  }
  if (rerun) void load(token);
}

/**
 * Orders turant dobara lao (jaise abhi naya order place hua). Login nahi hai to kuch nahi karta.
 * Purani list screen par rehti hai jab tak nayi na aa jaye.
 */
export function refreshOrders() {
  if (snap.key) void load(snap.key);
}

/**
 * Logged in user ke real orders.
 *   const { status, orders, counts, spent, cancel, reorder, reload } = useOrders();
 * Chal rahe orders ka status har 30 second me server se refresh hota hai.
 */
export function useOrders() {
  const { user } = useAuth();
  const token = user?.token ?? null;

  const s = useSyncExternalStore(subscribe, () => snap, () => LOADING);
  const mine = token && s.key === token ? s : LOADING;
  const status: LoadStatus = token ? mine.status : "ready";
  const orders = token ? mine.orders : [];

  useEffect(() => {
    if (token) void load(token);
  }, [token]);

  const hasActive = orders.some((o) => isActive(o.status));
  useEffect(() => {
    if (!token || !hasActive) return;
    const t = setInterval(() => void load(token), 30_000);
    return () => clearInterval(t);
  }, [token, hasActive]);

  const counts = {
    all: orders.length,
    active: orders.filter((o) => isActive(o.status)).length,
    delivered: orders.filter((o) => o.status === "delivered").length,
    cancelled: orders.filter((o) => o.status === "cancelled").length,
  };

  const spent = orders.filter((o) => o.status !== "cancelled").reduce((n, o) => n + o.total, 0);

  const reload = () => {
    if (token) void load(token);
  };

  // POST /api/users/orders/:id/cancel
  const cancel = async (id: string): Promise<{ ok: boolean; error?: string }> => {
    if (!token) return { ok: false, error: "Please log in again." };
    const res = await callApi<{ order?: unknown }>(`/api/users/orders/${id}/cancel`, { method: "POST", token });

    if (res.ok) {
      if (res.data?.order) {
        const updated = toOrder(res.data.order);
        emit({ ...snap, orders: snap.orders.map((o) => (o.id === updated.id ? updated : o)) });
      } else {
        void load(token);
      }
      return { ok: true };
    }

    if (res.status === 409) void load(token); // status badal chuka hai, fresh data lao
    return { ok: false, error: res.error || "Could not cancel the order." };
  };

  // "Buy again": items wapas cart me (price/stock cart page par server se dobara check hota hai)
  const reorder = (o: Order): boolean => {
    let all = true;
    for (const i of o.items) {
      if (!i.id) continue;
      const added = addToCart(
        { id: i.id, name: i.name, price: i.price, size: i.size, emoji: i.emoji, color: i.color, image: i.image, rating: 0 },
        i.qty
      );
      if (!added) all = false;
    }
    return all;
  };

  return { status, orders, counts, spent, error: mine.error, reload, cancel, reorder };
}