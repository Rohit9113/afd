// FILE PATH: hooks/useCartQuote.ts
"use client";

import { useEffect, useMemo, useState } from "react";
import { callApi } from "@/lib/api";
import type { CartItem } from "@/data/cart";

/**
 * Prices the cart on the SERVER (POST /api/cart/quote).
 * The browser only sends product ids and quantities. Prices, stock, shipping and the total come back from the
 * database, so a price edited in the browser never counts.
 *
 *   const { quote, status, retry } = useCartQuote(items);
 *   status: "loading" (asking the server) | "ready" | "error" (server could not be reached)
 *   quote : the last good answer (kept on screen while a new one is loading), or null the first time
 */

export type QuoteLine = {
  id: string;
  name: string; // "" when the product is gone
  size: string;
  price: number;
  oldPrice: number | null;
  image: string;
  emoji: string;
  color: string;
  qty: number;
  lineTotal: number;
  available: boolean;
  issue: "unavailable" | "out_of_stock" | "limited_stock" | null;
  availableQty?: number; // only with "limited_stock": how many can be bought
};

export type Quote = {
  items: QuoteLine[];
  summary: {
    count: number;
    subtotal: number;
    savings: number;
    shipping: number;
    total: number;
    freeShippingMin: number;
    amountForFreeShipping: number;
  };
  canCheckout: boolean;
};

export const isProductId = (id: string) => /^[a-f0-9]{24}$/i.test(id);

type Result = { key: string; quote: Quote | null; failed: boolean };

export function useCartQuote(items: CartItem[]) {
  // Only real product ids and quantities go to the server
  const lines = useMemo(() => items.filter((i) => isProductId(i.id)).map((i) => ({ id: i.id, qty: i.qty })), [items]);
  const key = useMemo(() => JSON.stringify(lines), [lines]);
  const [tick, setTick] = useState(0); // "Try again" bumps this to ask again
  const [result, setResult] = useState<Result | null>(null);
  const [lastGood, setLastGood] = useState<Quote | null>(null);

  useEffect(() => {
    if (lines.length === 0) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const res = await callApi<Quote>("/api/cart/quote", { method: "POST", body: { items: lines } });
      if (cancelled) return; // a newer cart is already being asked
      if (res.ok) {
        const q: Quote = { items: res.data.items, summary: res.data.summary, canCheckout: res.data.canCheckout };
        setLastGood(q);
        setResult({ key, quote: q, failed: false });
      } else {
        setResult({ key, quote: null, failed: true });
      }
    }, 250); // wait a moment, so tapping + / - quickly sends one request
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // tick: asking again after an error
  }, [key, lines, tick]);

  const empty = lines.length === 0;
  const current = result?.key === key; // the answer we have is for the cart on screen now
  const status: "loading" | "ready" | "error" = empty ? "ready" : !current ? "loading" : result.failed ? "error" : "ready";

  return {
    quote: empty ? null : current && result.quote ? result.quote : lastGood,
    status,
    retry: () => {
      setResult(null);
      setTick((t) => t + 1);
    },
  };
}