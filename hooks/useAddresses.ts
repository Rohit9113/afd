// FILE PATH: hooks/useAddresses.ts
"use client";

import { useCallback, useEffect, useState } from "react";
import { callApi } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";

/**
 * The logged-in customer's saved delivery addresses (server: /api/users/addresses).
 *
 *   const { status, addresses, max, reload, add, update, remove, makeDefault } = useAddresses();
 *   status: "idle" (not logged in) | "loading" | "ready" | "error"
 *
 * add / update / remove / makeDefault return { ok: true } or { ok: false, error, fields? }.
 * "fields" has a message per form field, for example { pincode: "Enter a valid 6-digit pincode" }.
 * After every change the list is loaded again from the server, so the default address and the order are always right.
 */

export const ADDRESS_LABELS = ["Home", "Work", "Other"] as const;
export type AddressLabel = (typeof ADDRESS_LABELS)[number];

export type Address = {
  id: string;
  label: AddressLabel;
  fullName: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
};

export type AddressInput = Omit<Address, "id" | "isDefault"> & { isDefault?: boolean };

export type AddressResult = { ok: true; address?: Address } | { ok: false; error: string; fields?: Record<string, string> };

const fetchList = (token: string) => callApi<{ addresses: Address[]; max: number }>("/api/users/addresses", { token });

type Loaded = { userId: string; addresses: Address[]; max: number };

export function useAddresses() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const token = user?.token ?? "";

  const [data, setData] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);

  // Asks the server and stores the answer (ignored if the customer changed meanwhile)
  const apply = useCallback(
    (res: Awaited<ReturnType<typeof fetchList>>, forUser: string): boolean => {
      if (res.ok) {
        setData({ userId: forUser, addresses: res.data.addresses, max: res.data.max });
        setFailed(false);
        return true;
      }
      setFailed(true);
      return false;
    },
    []
  );

  const reload = useCallback(async (): Promise<boolean> => {
    if (!userId || !token) return false;
    return apply(await fetchList(token), userId);
  }, [userId, token, apply]);

  useEffect(() => {
    if (!userId || !token) return;
    let cancelled = false;
    void fetchList(token).then((res) => {
      if (!cancelled) apply(res, userId);
    });
    return () => {
      cancelled = true;
    };
  }, [userId, token, apply]);

  const mine = data && data.userId === userId ? data : null; // never show another customer's list
  const status: "idle" | "loading" | "ready" | "error" = !userId ? "idle" : mine ? "ready" : failed ? "error" : "loading";

  const send = useCallback(
    async (path: string, method: "POST" | "PUT" | "PATCH" | "DELETE", body?: unknown): Promise<AddressResult> => {
      const res = await callApi<{ address?: Address }>(path, { method, body, token });
      if (!res.ok) return { ok: false, error: res.error, fields: res.data?.fields };
      await reload();
      return { ok: true, address: res.data.address };
    },
    [token, reload]
  );

  return {
    status,
    addresses: mine?.addresses ?? [],
    max: mine?.max ?? 10,
    reload,
    add: (input: AddressInput) => send("/api/users/addresses", "POST", input),
    update: (id: string, input: AddressInput) => send(`/api/users/addresses/${id}`, "PUT", input),
    remove: (id: string) => send(`/api/users/addresses/${id}`, "DELETE"),
    makeDefault: (id: string) => send(`/api/users/addresses/${id}/default`, "PATCH"),
  };
}