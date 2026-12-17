"use client";

/**
 * FILE PATH: components/admin/CustomersAdmin.tsx
 * Page: /admin/customers
 *
 * Real API: GET /api/admin/customers (list, search, counts)
 *           GET /api/admin/customers/:id (detail + latest orders)
 *           PATCH /api/admin/customers/:id/block { blocked }
 */
import { useEffect, useState } from "react";
import { HiOutlineEye, HiOutlineNoSymbol } from "react-icons/hi2";
import { adminApi } from "@/data/admin";
import { ConfirmDialog, EmptyState, Modal, PageHeader, Pager, btnDanger, btnGhost, btnPrimary, iconBtn } from "./ui";
import { pageInfo } from "./paging";

const LIMIT = 20;

/* ---------- Server data (lib/customers.ts serializeCustomer) ---------- */
type Customer = {
  id: string;
  name: string;
  email: string;
  phone: string;
  blocked: boolean;
  orderCount: number;
  totalSpent: number;
  lastOrderAt: string | null;
  lastLoginAt: string | null;
  createdAt: string | null;
};

type OrderLine = {
  id: string;
  orderNumber: string;
  status: string;
  total: number;
  itemCount: number;
  createdAt: string | null;
  payment?: { label?: string; paid?: boolean };
};

type Counts = { all?: number; blocked?: number; active?: number };

const money = (n: number) => `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
const fmtDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "";
const fmtDay = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");

const STATUS_LABEL: Record<string, string> = {
  placed: "Placed",
  packed: "Packed",
  shipped: "Shipped",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

/* ---------- Filters ---------- */
type Filters = { q: string; blocked: "" | "true" | "false"; sort: string; page: number };
const START: Filters = { q: "", blocked: "", sort: "newest", page: 1 };

const SORTS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "name", label: "Name A-Z" },
];

function buildQuery(f: Filters): string {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.blocked) p.set("blocked", f.blocked);
  p.set("sort", f.sort);
  p.set("page", String(f.page));
  p.set("limit", String(LIMIT));
  return p.toString();
}

type Result = { key: string; customers: Customer[]; counts: Counts; hasNext: boolean; error: string };
type Detail = { id: string; orders: OrderLine[]; error: string };

function Avatar({ name, blocked }: { name: string; blocked: boolean }) {
  return (
    <span
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white ${
        blocked ? "bg-gray-400" : "bg-linear-to-br from-green-600 to-emerald-400"
      }`}
    >
      {name.charAt(0).toUpperCase() || "?"}
    </span>
  );
}

/* ---------- Main ---------- */
export default function CustomersAdmin() {
  const [filters, setFilters] = useState<Filters>(START);
  const [qInput, setQInput] = useState("");
  const [tick, setTick] = useState(0);
  const [result, setResult] = useState<Result | null>(null);

  const [selected, setSelected] = useState<Customer | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [blocking, setBlocking] = useState<Customer | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  const qs = buildQuery(filters);
  const key = `${qs}|${tick}`;
  const loading = result?.key !== key;
  const customers = result?.customers ?? [];
  const counts = result?.counts ?? {};
  const hasFilters = filters.q !== "" || filters.blocked !== "";
  const reload = () => setTick((t) => t + 1);

  /* ----- list (server se) ----- */
  useEffect(() => {
    let cancelled = false;
    const page = filters.page;
    void adminApi<{ customers: Customer[]; counts?: Counts; pagination?: unknown }>(`/api/admin/customers?${qs}`).then((res) => {
      if (cancelled) return;
      if (res.ok) {
        const list = Array.isArray(res.data.customers) ? res.data.customers : [];
        setResult({ key, customers: list, counts: res.data.counts ?? {}, hasNext: pageInfo(res.data.pagination, list.length, page, LIMIT).hasNext, error: "" });
      } else {
        setResult((prev) => ({ key, customers: prev?.customers ?? [], counts: prev?.counts ?? {}, hasNext: false, error: res.error }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [key, qs, filters.page]);

  /* ----- search: 350ms ruk kar ----- */
  useEffect(() => {
    const t = setTimeout(() => {
      const q = qInput.trim();
      setFilters((f) => (f.q === q ? f : { ...f, q, page: 1 }));
    }, 350);
    return () => clearTimeout(t);
  }, [qInput]);

  /* ----- detail: customer ke latest orders ----- */
  const selectedId = selected?.id;
  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    void adminApi<{ customer?: Customer; orders?: OrderLine[] }>(`/api/admin/customers/${selectedId}`).then((res) => {
      if (cancelled) return;
      if (res.ok) setDetail({ id: selectedId, orders: Array.isArray(res.data.orders) ? res.data.orders : [], error: "" });
      else setDetail({ id: selectedId, orders: [], error: res.error });
    });
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  const detailLoading = !!selected && detail?.id !== selected.id;
  const setFilter = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch, page: 1 }));

  const patchLocal = (c: Customer) => {
    setResult((prev) => (prev ? { ...prev, customers: prev.customers.map((x) => (x.id === c.id ? c : x)) } : prev));
    setSelected((s) => (s && s.id === c.id ? c : s));
  };

  /* ----- block / unblock ----- */
  const setBlocked = async (c: Customer, blocked: boolean) => {
    if (busy) return;
    setBusy(true);
    setActionError("");
    const res = await adminApi(`/api/admin/customers/${c.id}/block`, { method: "PATCH", body: { blocked } });
    setBusy(false);
    setBlocking(null);
    if (!res.ok) {
      setActionError(res.error);
      return;
    }
    patchLocal({ ...c, blocked });
    reload(); // tabs ke counts sahi ho jayein
  };

  const tabs: { value: Filters["blocked"]; label: string; count?: number }[] = [
    { value: "", label: "All", count: counts.all },
    { value: "false", label: "Active", count: counts.active },
    { value: "true", label: "Blocked", count: counts.blocked },
  ];

  return (
    <>
      <PageHeader title="Customers" subtitle="People who have an account on your website. Block someone to log them out and stop them from logging in." />

      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Customer status">
        {tabs.map((t) => (
          <button
            key={t.value || "all"}
            role="tab"
            aria-selected={filters.blocked === t.value}
            onClick={() => setFilter({ blocked: t.value })}
            className={`rounded-full px-4 py-1.5 text-xs font-bold transition-colors ${
              filters.blocked === t.value ? "bg-green-800 text-white" : "bg-white text-green-900 ring-1 ring-green-200 hover:bg-green-50"
            }`}
          >
            {t.label}
            {typeof t.count === "number" && <span className="ml-1.5 opacity-70">{t.count}</span>}
          </button>
        ))}
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_190px]">
        <input
          value={qInput}
          onChange={(e) => setQInput(e.target.value)}
          placeholder="Search name, email or phone..."
          aria-label="Search customers"
          className="w-full rounded-xl border border-green-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-green-700 focus:ring-4 focus:ring-green-700/10"
        />
        <select
          value={filters.sort}
          onChange={(e) => setFilter({ sort: e.target.value })}
          aria-label="Sort customers"
          className="w-full rounded-xl border border-green-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-green-700 focus:ring-4 focus:ring-green-700/10"
        >
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      {actionError && (
        <p role="alert" className="mb-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {actionError}
        </p>
      )}

      {/* ---------- List ---------- */}
      {result === null ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading customers">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="h-20 animate-pulse rounded-2xl border border-green-100 bg-white" />
          ))}
        </div>
      ) : result.error && customers.length === 0 ? (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="text-sm font-semibold text-red-700">{result.error}</p>
          <button onClick={reload} className={`${btnGhost} mt-4`}>
            Try again
          </button>
        </div>
      ) : customers.length === 0 ? (
        <EmptyState emoji="👥" text={hasFilters ? "No customers match your search." : "No customers yet."} />
      ) : (
        <>
          {result.error && (
            <p role="alert" className="mb-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              {result.error}{" "}
              <button onClick={reload} className="font-bold underline">
                Try again
              </button>
            </p>
          )}
          <ul className={`space-y-3 transition-opacity ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
            {customers.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl border border-green-100 bg-white p-4 shadow-sm">
                <div className="flex min-w-60 flex-1 items-center gap-3">
                  <Avatar name={c.name} blocked={c.blocked} />
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-green-950">
                      <span className="truncate">{c.name}</span>
                      {c.blocked && <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">BLOCKED</span>}
                    </p>
                    <p className="truncate text-xs text-green-900/70">{c.email}</p>
                    <p className="text-xs text-green-900/70">{c.phone}</p>
                  </div>
                </div>

                <div className="text-sm">
                  <p className="font-extrabold text-green-950">{money(c.totalSpent)}</p>
                  <p className="text-xs text-green-900/70">
                    {c.orderCount} order{c.orderCount === 1 ? "" : "s"}
                  </p>
                  <p className="text-[11px] text-green-900/60">Joined {fmtDay(c.createdAt)}</p>
                </div>

                <div className="ml-auto flex items-center gap-1">
                  {c.blocked ? (
                    <button onClick={() => void setBlocked(c, false)} disabled={busy} className={btnGhost}>
                      Unblock
                    </button>
                  ) : (
                    <button onClick={() => setBlocking(c)} disabled={busy} aria-label={`Block ${c.name}`} className={`${iconBtn} hover:bg-red-50 hover:text-red-600`}>
                      <HiOutlineNoSymbol size={20} />
                    </button>
                  )}
                  <button onClick={() => setSelected(c)} aria-label={`View ${c.name}`} className={iconBtn}>
                    <HiOutlineEye size={20} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <Pager page={filters.page} hasNext={result.hasNext} busy={loading} onPage={(page) => setFilters((f) => ({ ...f, page }))} />
        </>
      )}

      {/* ---------- Customer detail ---------- */}
      <Modal
        wide
        open={selected !== null}
        title={selected?.name ?? "Customer"}
        onClose={() => setSelected(null)}
        footer={
          selected && (
            <>
              <button onClick={() => setSelected(null)} className={btnGhost}>
                Close
              </button>
              {selected.blocked ? (
                <button onClick={() => void setBlocked(selected, false)} disabled={busy} className={btnPrimary}>
                  {busy ? "Saving..." : "Unblock customer"}
                </button>
              ) : (
                <button onClick={() => setBlocking(selected)} disabled={busy} className={btnDanger}>
                  Block customer
                </button>
              )}
            </>
          )
        }
      >
        {selected && (
          <div className="space-y-5 text-sm">
            <div className="flex items-center gap-3">
              <Avatar name={selected.name} blocked={selected.blocked} />
              <div className="min-w-0">
                <p className="font-bold text-green-950">
                  {selected.name} {selected.blocked && <span className="ml-1 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">BLOCKED</span>}
                </p>
                <p className="break-all text-xs text-green-900/80">{selected.email}</p>
                <p className="text-xs text-green-900/80">{selected.phone}</p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-green-50/70 p-3">
                <p className="text-[11px] font-bold uppercase tracking-wide text-green-900/60">Orders</p>
                <p className="mt-1 text-lg font-extrabold text-green-950">{selected.orderCount}</p>
              </div>
              <div className="rounded-xl bg-green-50/70 p-3">
                <p className="text-[11px] font-bold uppercase tracking-wide text-green-900/60">Spent</p>
                <p className="mt-1 text-lg font-extrabold text-green-950">{money(selected.totalSpent)}</p>
              </div>
              <div className="rounded-xl bg-green-50/70 p-3">
                <p className="text-[11px] font-bold uppercase tracking-wide text-green-900/60">Last login</p>
                <p className="mt-1 text-xs font-semibold text-green-950">{selected.lastLoginAt ? fmtDate(selected.lastLoginAt) : "Never"}</p>
              </div>
            </div>
            <p className="text-xs text-green-900/60">
              Joined {fmtDate(selected.createdAt)}
              {selected.lastOrderAt ? ` · Last order ${fmtDate(selected.lastOrderAt)}` : ""}
            </p>
            <p className="text-[11px] text-green-900/60">Spent does not include cancelled orders.</p>

            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-green-900/60">Latest orders</p>
              {detailLoading ? (
                <div className="h-16 animate-pulse rounded-xl bg-green-50" aria-busy="true" />
              ) : detail?.error ? (
                <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                  {detail.error}
                </p>
              ) : !detail || detail.orders.length === 0 ? (
                <p className="rounded-xl bg-green-50/70 px-4 py-3 text-xs text-green-900/70">No orders yet.</p>
              ) : (
                <ul className="divide-y divide-green-100 rounded-xl border border-green-100">
                  {detail.orders.map((o) => (
                    <li key={o.id} className="flex items-center justify-between gap-3 p-3">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-green-950">{o.orderNumber}</p>
                        <p className="text-[11px] text-green-900/70">
                          {fmtDate(o.createdAt)} · {o.itemCount} item{o.itemCount === 1 ? "" : "s"}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-xs font-bold text-green-950">{money(o.total)}</p>
                        <p className="text-[11px] font-semibold text-green-900/70">{STATUS_LABEL[o.status] ?? o.status}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* ---------- Block confirm ---------- */}
      <ConfirmDialog
        open={blocking !== null}
        title="Block customer?"
        message={`${blocking?.name ?? ""} will be logged out at once and cannot log in until you unblock them. Their old orders stay as they are.`}
        confirmLabel="Block"
        onConfirm={() => blocking && void setBlocked(blocking, true)}
        onCancel={() => setBlocking(null)}
      />
    </>
  );
}