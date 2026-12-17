"use client";

/**
 * FILE PATH: components/admin/OrdersAdmin.tsx
 * Page: /admin/orders
 *
 * Real API: GET /api/admin/orders (list, filters, counts)
 *           PATCH /api/admin/orders/:id/status (sirf aage badhta hai)
 *           POST /api/admin/orders/:id/cancel (sirf placed / packed)
 *           DELETE /api/admin/orders/:id (sirf delivered / cancelled)
 */
import { useEffect, useState } from "react";
import Image from "next/image";
import { HiOutlineEye, HiOutlineTrash } from "react-icons/hi2";
import { adminApi } from "@/data/admin";
import { assetUrl } from "@/lib/api";
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  PageHeader,
  Pager,
  TextField,
  btnDanger,
  btnGhost,
  btnPrimary,
  iconBtn,
} from "./ui";
import { pageInfo } from "./paging";

const LIMIT = 20;

/* ---------- Status ---------- */
type Status = "placed" | "packed" | "shipped" | "out_for_delivery" | "delivered" | "cancelled";

const FLOW: Status[] = ["placed", "packed", "shipped", "out_for_delivery", "delivered"];
const CANCELLABLE: Status[] = ["placed", "packed"]; // server ka rule: shipping se pehle
const DELETABLE: Status[] = ["delivered", "cancelled"];

const LABEL: Record<Status, string> = {
  placed: "Placed",
  packed: "Packed",
  shipped: "Shipped",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

const BADGE: Record<Status, string> = {
  placed: "bg-sky-100 text-sky-800",
  packed: "bg-amber-100 text-amber-800",
  shipped: "bg-indigo-100 text-indigo-800",
  out_for_delivery: "bg-orange-100 text-orange-800",
  delivered: "bg-green-100 text-green-800",
  cancelled: "bg-red-100 text-red-700",
};

const nextOf = (s: Status): Status | null => {
  const i = FLOW.indexOf(s);
  return i >= 0 && i < FLOW.length - 1 ? FLOW[i + 1] : null;
};

/* ---------- Server order (lib/orders.ts serializeOrder) ---------- */
type Order = {
  id: string;
  orderNumber: string;
  status: Status;
  customer: { name: string; email: string; phone: string };
  address: { line1: string; line2: string; city: string; state: string; pincode: string };
  items: { productId: string | null; name: string; size: string; price: number; qty: number; lineTotal: number; emoji: string; color: string; image: string }[];
  itemCount: number;
  subtotal: number;
  shipping: number;
  total: number;
  payment: { method: string; label: string; paid: boolean; detail: string };
  statusHistory: { status: Status; at: string }[];
  deliveredAt: string | null;
  cancelledAt: string | null;
  cancelReason: string;
  createdAt: string | null;
};

type Counts = Partial<Record<Status | "all", number>>;

const money = (n: number) => `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
const fmtDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "";

/* ---------- Filters ---------- */
type Filters = { q: string; status: "" | Status; paid: "" | "true" | "false"; sort: string; page: number };
const START: Filters = { q: "", status: "", paid: "", sort: "newest", page: 1 };

const SORTS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "total_desc", label: "Total: high to low" },
  { value: "total_asc", label: "Total: low to high" },
];

function buildQuery(f: Filters): string {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.status) p.set("status", f.status);
  if (f.paid) p.set("paid", f.paid);
  p.set("sort", f.sort);
  p.set("page", String(f.page));
  p.set("limit", String(LIMIT));
  return p.toString();
}

type Result = { key: string; orders: Order[]; counts: Counts; hasNext: boolean; error: string };

function StatusBadge({ status }: { status: Status }) {
  return <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${BADGE[status] ?? "bg-gray-100 text-gray-700"}`}>{LABEL[status] ?? status}</span>;
}

/* ---------- Main ---------- */
export default function OrdersAdmin() {
  const [filters, setFilters] = useState<Filters>(START);
  const [qInput, setQInput] = useState("");
  const [tick, setTick] = useState(0);
  const [result, setResult] = useState<Result | null>(null);

  const [selected, setSelected] = useState<Order | null>(null);
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState("");
  const [cancelling, setCancelling] = useState<Order | null>(null);
  const [reason, setReason] = useState("");
  const [deleting, setDeleting] = useState<Order | null>(null);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");

  const qs = buildQuery(filters);
  const key = `${qs}|${tick}`;
  const loading = result?.key !== key;
  const orders = result?.orders ?? [];
  const counts = result?.counts ?? {};
  const hasFilters = filters.q !== "" || filters.status !== "" || filters.paid !== "";
  const reload = () => setTick((t) => t + 1);

  /* ----- list (server se) ----- */
  useEffect(() => {
    let cancelled = false;
    const page = filters.page;
    void adminApi<{ orders: Order[]; counts?: Counts; pagination?: unknown }>(`/api/admin/orders?${qs}`).then((res) => {
      if (cancelled) return;
      if (res.ok) {
        const list = Array.isArray(res.data.orders) ? res.data.orders : [];
        setResult({ key, orders: list, counts: res.data.counts ?? {}, hasNext: pageInfo(res.data.pagination, list.length, page, LIMIT).hasNext, error: "" });
      } else {
        setResult((prev) => ({ key, orders: prev?.orders ?? [], counts: prev?.counts ?? {}, hasNext: false, error: res.error }));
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

  const setFilter = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch, page: 1 }));

  /* ----- ek order ka naya hissa list aur khule modal me ----- */
  const patchLocal = (o: Order) => {
    setResult((prev) => (prev ? { ...prev, orders: prev.orders.map((x) => (x.id === o.id ? o : x)) } : prev));
    setSelected((s) => (s && s.id === o.id ? o : s));
  };

  /* ----- status aage badhao ----- */
  const advance = async (o: Order) => {
    const next = nextOf(o.status);
    if (!next || busy) return;
    setBusy(true);
    setModalError("");
    setActionError("");
    setNotice("");
    const res = await adminApi<{ order?: Order }>(`/api/admin/orders/${o.id}/status`, { method: "PATCH", body: { status: next } });
    setBusy(false);

    if (!res.ok) {
      setModalError(res.error);
      setActionError(res.error);
      if (res.status === 409) reload(); // status pehle hi badal chuka hai
      return;
    }
    const updated: Order =
      res.data.order && typeof res.data.order === "object"
        ? res.data.order
        : { ...o, status: next, payment: next === "delivered" ? { ...o.payment, paid: true } : o.payment }; // delivered par COD paid ho jata hai
    patchLocal(updated);
    reload(); // counts aur tabs sahi ho jayein
  };

  /* ----- cancel ----- */
  const openCancel = (o: Order) => {
    setReason("");
    setModalError("");
    setCancelling(o);
  };

  const confirmCancel = async () => {
    if (!cancelling || busy) return;
    const o = cancelling;
    setBusy(true);
    setModalError("");
    const res = await adminApi<{ order?: Order; refundNeeded?: boolean }>(`/api/admin/orders/${o.id}/cancel`, {
      method: "POST",
      body: reason.trim() ? { reason: reason.trim() } : {},
    });
    setBusy(false);

    if (!res.ok) {
      setModalError(res.error);
      if (res.status === 409) reload();
      return;
    }
    setCancelling(null);
    const updated: Order =
      res.data.order && typeof res.data.order === "object" ? res.data.order : { ...o, status: "cancelled", cancelReason: reason.trim() };
    patchLocal(updated);
    setNotice(
      res.data.refundNeeded
        ? `Order ${o.orderNumber} cancelled. It was paid online, so the money has to be refunded to the customer.`
        : `Order ${o.orderNumber} cancelled.`
    );
    reload();
  };

  /* ----- delete ----- */
  const confirmDelete = async () => {
    if (!deleting) return;
    const o = deleting;
    setDeleting(null);
    setActionError("");
    setNotice("");
    const res = await adminApi(`/api/admin/orders/${o.id}`, { method: "DELETE" });
    if (!res.ok) {
      setActionError(res.error);
      setModalError(res.error);
      if (res.status === 409) reload();
      return;
    }
    setSelected(null);
    if (orders.length === 1 && filters.page > 1) setFilters((f) => ({ ...f, page: f.page - 1 }));
    else reload();
  };

  const tabs: { value: "" | Status; label: string; count?: number }[] = [
    { value: "", label: "All", count: counts.all },
    ...(["placed", "packed", "shipped", "out_for_delivery", "delivered", "cancelled"] as Status[]).map((s) => ({
      value: s,
      label: LABEL[s],
      count: counts[s],
    })),
  ];

  return (
    <>
      <PageHeader title="Orders" subtitle="Track orders and move them step by step: Placed, Packed, Shipped, Out for delivery, Delivered." />

      {/* Status tabs */}
      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Order status">
        {tabs.map((t) => (
          <button
            key={t.value || "all"}
            role="tab"
            aria-selected={filters.status === t.value}
            onClick={() => setFilter({ status: t.value })}
            className={`rounded-full px-4 py-1.5 text-xs font-bold transition-colors ${
              filters.status === t.value ? "bg-green-800 text-white" : "bg-white text-green-900 ring-1 ring-green-200 hover:bg-green-50"
            }`}
          >
            {t.label}
            {typeof t.count === "number" && <span className="ml-1.5 opacity-70">{t.count}</span>}
          </button>
        ))}
      </div>

      {/* Search + filters */}
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_170px_190px]">
        <input
          value={qInput}
          onChange={(e) => setQInput(e.target.value)}
          placeholder="Search order number, name, phone, email..."
          aria-label="Search orders"
          className="w-full rounded-xl border border-green-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-green-700 focus:ring-4 focus:ring-green-700/10"
        />
        <select
          value={filters.paid}
          onChange={(e) => setFilter({ paid: e.target.value as Filters["paid"] })}
          aria-label="Filter by payment"
          className="w-full rounded-xl border border-green-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-green-700 focus:ring-4 focus:ring-green-700/10"
        >
          <option value="">Paid and unpaid</option>
          <option value="true">Paid</option>
          <option value="false">Not paid yet</option>
        </select>
        <select
          value={filters.sort}
          onChange={(e) => setFilter({ sort: e.target.value })}
          aria-label="Sort orders"
          className="w-full rounded-xl border border-green-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-green-700 focus:ring-4 focus:ring-green-700/10"
        >
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      {notice && (
        <p role="status" className="mb-3 rounded-xl bg-green-50 px-4 py-3 text-sm font-medium text-green-800">
          {notice}
        </p>
      )}
      {actionError && (
        <p role="alert" className="mb-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {actionError}
        </p>
      )}

      {/* ---------- List ---------- */}
      {result === null ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading orders">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl border border-green-100 bg-white" />
          ))}
        </div>
      ) : result.error && orders.length === 0 ? (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="text-sm font-semibold text-red-700">{result.error}</p>
          <button onClick={reload} className={`${btnGhost} mt-4`}>
            Try again
          </button>
        </div>
      ) : orders.length === 0 ? (
        <EmptyState emoji="🧾" text={hasFilters ? "No orders match your search." : "No orders yet."} />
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
            {orders.map((o) => {
              const next = nextOf(o.status);
              return (
                <li key={o.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl border border-green-100 bg-white p-4 shadow-sm">
                  <div className="min-w-48 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-green-950">
                      {o.orderNumber}
                      <StatusBadge status={o.status} />
                    </p>
                    <p className="mt-0.5 text-xs text-green-900/70">
                      {o.customer.name} · {o.customer.phone}
                    </p>
                    <p className="text-xs text-green-900/60">{fmtDate(o.createdAt)}</p>
                  </div>

                  <div className="text-sm">
                    <p className="font-extrabold text-green-950">{money(o.total)}</p>
                    <p className="text-xs text-green-900/70">
                      {o.itemCount} item{o.itemCount === 1 ? "" : "s"} · {o.payment.label}
                    </p>
                    <span
                      className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${o.payment.paid ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}
                    >
                      {o.payment.paid ? "PAID" : "NOT PAID"}
                    </span>
                  </div>

                  <div className="ml-auto flex items-center gap-2">
                    {next && (
                      <button onClick={() => void advance(o)} disabled={busy} className={btnPrimary}>
                        Mark {LABEL[next]}
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setModalError("");
                        setSelected(o);
                      }}
                      aria-label={`View order ${o.orderNumber}`}
                      className={iconBtn}
                    >
                      <HiOutlineEye size={20} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          <Pager page={filters.page} hasNext={result.hasNext} busy={loading} onPage={(page) => setFilters((f) => ({ ...f, page }))} />
        </>
      )}

      {/* ---------- Order detail ---------- */}
      <Modal
        wide
        open={selected !== null && cancelling === null}
        title={selected ? `Order ${selected.orderNumber}` : "Order"}
        onClose={() => !busy && setSelected(null)}
        footer={
          selected && (
            <>
              {modalError && (
                <p role="alert" className="mr-auto text-xs font-medium text-red-600">
                  {modalError}
                </p>
              )}
              {DELETABLE.includes(selected.status) && (
                <button onClick={() => setDeleting(selected)} disabled={busy} className={`${btnGhost} text-red-600`}>
                  <HiOutlineTrash size={16} />
                  Delete
                </button>
              )}
              {CANCELLABLE.includes(selected.status) && (
                <button onClick={() => openCancel(selected)} disabled={busy} className={btnDanger}>
                  Cancel order
                </button>
              )}
              {nextOf(selected.status) && (
                <button onClick={() => void advance(selected)} disabled={busy} className={btnPrimary}>
                  {busy ? "Saving..." : `Mark ${LABEL[nextOf(selected.status) as Status]}`}
                </button>
              )}
            </>
          )
        }
      >
        {selected && (
          <div className="space-y-5 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={selected.status} />
              <span className="text-xs text-green-900/70">Placed {fmtDate(selected.createdAt)}</span>
            </div>

            {selected.status === "cancelled" && (
              <p className="rounded-xl bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                Cancelled {fmtDate(selected.cancelledAt)}
                {selected.cancelReason ? `. Reason: ${selected.cancelReason}` : ""}
              </p>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl bg-green-50/70 p-4">
                <p className="text-[11px] font-bold uppercase tracking-wide text-green-900/60">Customer</p>
                <p className="mt-1 font-semibold text-green-950">{selected.customer.name}</p>
                <p className="text-xs text-green-900/80">{selected.customer.phone}</p>
                <p className="break-all text-xs text-green-900/80">{selected.customer.email}</p>
              </div>
              <div className="rounded-xl bg-green-50/70 p-4">
                <p className="text-[11px] font-bold uppercase tracking-wide text-green-900/60">Deliver to</p>
                <p className="mt-1 text-xs leading-relaxed text-green-950">
                  {selected.address.line1}
                  {selected.address.line2 ? `, ${selected.address.line2}` : ""}
                  <br />
                  {selected.address.city}, {selected.address.state} - {selected.address.pincode}
                </p>
              </div>
            </div>

            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-green-900/60">Items</p>
              <ul className="divide-y divide-green-100 rounded-xl border border-green-100">
                {selected.items.map((it, i) => (
                  <li key={`${it.productId ?? "x"}-${i}`} className="flex items-center gap-3 p-3">
                    <span className={`relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg text-2xl ${it.color || "bg-green-50"}`}>
                      {it.image ? <Image src={assetUrl(it.image) ?? it.image} alt="" fill unoptimized sizes="48px" className="object-contain p-1" /> : it.emoji || "🛍️"}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-xs font-semibold text-green-950">{it.name}</p>
                      <p className="text-[11px] text-green-900/70">
                        {it.size} · {money(it.price)} × {it.qty}
                      </p>
                    </div>
                    <p className="text-xs font-bold text-green-950">{money(it.lineTotal)}</p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl bg-green-50/70 p-4 text-xs">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{money(selected.subtotal)}</span>
              </div>
              <div className="mt-1 flex justify-between">
                <span>Shipping</span>
                <span>{selected.shipping === 0 ? "Free" : money(selected.shipping)}</span>
              </div>
              <div className="mt-2 flex justify-between border-t border-green-200 pt-2 text-sm font-extrabold text-green-950">
                <span>Total</span>
                <span>{money(selected.total)}</span>
              </div>
              <p className="mt-2 text-green-900/80">
                {selected.payment.label}
                {selected.payment.detail ? ` (${selected.payment.detail})` : ""} ·{" "}
                <span className={selected.payment.paid ? "font-bold text-green-700" : "font-bold text-amber-700"}>{selected.payment.paid ? "Paid" : "Not paid yet"}</span>
              </p>
            </div>

            {selected.statusHistory.length > 0 && (
              <div>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-green-900/60">History</p>
                <ol className="space-y-1.5 text-xs">
                  {selected.statusHistory.map((h, i) => (
                    <li key={i} className="flex justify-between gap-3">
                      <span className="font-semibold text-green-950">{LABEL[h.status] ?? h.status}</span>
                      <span className="text-green-900/70">{fmtDate(h.at)}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {nextOf(selected.status) === "delivered" && !selected.payment.paid && (
              <p className="text-[11px] text-green-900/60">When you mark this order Delivered, a Cash on Delivery payment is marked as paid.</p>
            )}
          </div>
        )}
      </Modal>

      {/* ---------- Cancel ---------- */}
      <Modal
        open={cancelling !== null}
        title={cancelling ? `Cancel order ${cancelling.orderNumber}?` : "Cancel order"}
        onClose={() => !busy && setCancelling(null)}
        footer={
          <>
            {modalError && (
              <p role="alert" className="mr-auto text-xs font-medium text-red-600">
                {modalError}
              </p>
            )}
            <button onClick={() => setCancelling(null)} disabled={busy} className={btnGhost}>
              Keep order
            </button>
            <button onClick={() => void confirmCancel()} disabled={busy} className={btnDanger}>
              {busy ? "Cancelling..." : "Yes, cancel order"}
            </button>
          </>
        }
      >
        <p className="mb-4 text-sm text-green-900/80">The customer will see this order as Cancelled. This cannot be undone.</p>
        <TextField label="Reason (optional)" value={reason} onChange={setReason} maxLength={200} placeholder="e.g. Out of stock" hint="Shown on the order. Up to 200 characters." />
      </Modal>

      {/* ---------- Delete ---------- */}
      <ConfirmDialog
        open={deleting !== null}
        title="Delete order?"
        message={`Order ${deleting?.orderNumber ?? ""} will be removed from the records for good. Only delivered or cancelled orders can be deleted.`}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}