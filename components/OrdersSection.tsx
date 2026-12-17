// FILE PATH: components/OrdersSection.tsx
"use client";

import { useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, type Variants } from "motion/react";
import {
  HiCheck,
  HiOutlineArrowPath,
  HiOutlineCheckCircle,
  HiOutlineChevronDown,
  HiOutlineClipboardDocumentList,
  HiOutlineCurrencyRupee,
  HiOutlineTruck,
} from "react-icons/hi2";
import { CANCELLABLE, STAGES, isActive, useOrders, type Order, type OrderItem, type OrderStatus } from "@/hooks/useOrders";

const EASE = [0.22, 1, 0.36, 1] as const;
const SPRING = { type: "spring" as const, stiffness: 400, damping: 17 };

const money = (n: number) =>
  `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fmtDate = (t: number) =>
  t
    ? new Date(t).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })
    : "";

const STATUS_UI: Record<OrderStatus, { label: string; badge: string }> = {
  placed: { label: "Order placed", badge: "bg-amber-100 text-amber-700" },
  packed: { label: "Packed", badge: "bg-amber-100 text-amber-700" },
  shipped: { label: "Shipped", badge: "bg-sky-100 text-sky-700" },
  out_for_delivery: { label: "Out for delivery", badge: "bg-violet-100 text-violet-700" },
  delivered: { label: "Delivered", badge: "bg-green-100 text-green-700" },
  cancelled: { label: "Cancelled", badge: "bg-red-100 text-red-700" },
};

type Filter = "all" | "active" | "delivered" | "cancelled";

const rise: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
};

/* ---------- Payment ki line ---------- */
function paymentNote(o: Order) {
  if (o.status === "cancelled") return o.payment.paid ? "Refund will be credited in 5-7 days" : "No payment was taken";
  if (o.payment.paid) return `Paid via ${o.payment.label}${o.payment.detail ? ` (${o.payment.detail})` : ""}`;
  return o.status === "delivered" ? "Paid in cash on delivery" : "Pay in cash on delivery";
}

/* ---------- Progress tracker ---------- */
function Tracker({ stage }: { stage: number }) {
  const last = STAGES.length - 1;

  return (
    <div className="relative mt-5">
      <div className="absolute left-[10%] right-[10%] top-3.5 h-1 rounded-full bg-green-100" />
      <motion.div
        initial={false}
        animate={{ width: `${(stage / last) * 80}%` }}
        transition={{ duration: 0.8, ease: EASE }}
        className="absolute left-[10%] top-3.5 h-1 rounded-full bg-linear-to-r from-green-600 to-emerald-500"
      />

      <ol className="relative grid grid-cols-5">
        {STAGES.map((s, i) => {
          const done = i <= stage;
          const current = i === stage && stage < last;
          return (
            <li key={s.status} className="flex flex-col items-center text-center">
              <motion.span
                animate={current ? { scale: [1, 1.18, 1] } : { scale: 1 }}
                transition={current ? { duration: 1.6, repeat: Infinity } : undefined}
                className={`z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold transition-colors ${
                  done ? "border-green-600 bg-green-600 text-white" : "border-green-200 bg-white text-green-300"
                }`}
              >
                {done ? <HiCheck size={14} /> : i + 1}
              </motion.span>
              <span
                className={`mt-2 text-[10px] leading-tight sm:text-xs ${
                  done ? "font-semibold text-green-950" : "text-green-900/50"
                }`}
              >
                {s.short}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* ---------- Item chip (image, nahi to emoji) ---------- */
function ItemChip({ item }: { item: OrderItem }) {
  const [failed, setFailed] = useState(false);

  return (
    <span
      title={`${item.name} × ${item.qty}`}
      className={`relative flex h-12 w-12 items-center justify-center rounded-xl text-2xl ${item.color}`}
    >
      {item.image && !failed ? (
        <Image
          src={item.image}
          alt={item.name}
          fill
          sizes="48px"
          onError={() => setFailed(true)}
          className="rounded-xl object-contain p-1"
        />
      ) : (
        item.emoji
      )}
      {item.qty > 1 && (
        <span className="absolute -right-1.5 -top-1.5 z-10 rounded-full bg-green-800 px-1.5 text-[10px] font-bold text-white">
          ×{item.qty}
        </span>
      )}
    </span>
  );
}

/* ---------- Ek order ka card ---------- */
function OrderCard({
  o,
  onCancel,
  onReorder,
}: {
  o: Order;
  onCancel: (id: string) => Promise<{ ok: boolean; error?: string }>;
  onReorder: (o: Order) => boolean;
}) {
  const [open, setOpen] = useState(isActive(o.status));
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const [reordered, setReordered] = useState(false);

  const ui = STATUS_UI[o.status];
  const canCancel = CANCELLABLE.includes(o.status);
  const itemCount = o.items.reduce((n, i) => n + i.qty, 0);
  const shown = o.items.slice(0, 4);
  const extra = o.items.length - shown.length;

  const handleReorder = () => {
    if (!onReorder(o)) return;
    setReordered(true);
    setTimeout(() => setReordered(false), 1800);
  };

  const handleCancel = async () => {
    if (cancelling) return;
    setCancelling(true);
    setCancelError("");
    const res = await onCancel(o.id);
    setCancelling(false);
    if (!res.ok) {
      setConfirming(false);
      setCancelError(res.error || "Could not cancel the order.");
    }
  };

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.35, ease: EASE }}
      className="rounded-2xl border border-white bg-white/90 p-5 shadow-md backdrop-blur-sm"
    >
      {/* Top row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-green-950">{o.orderNumber}</p>
          <p className="mt-0.5 text-xs text-green-900/60">{fmtDate(o.createdAt)}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${ui.badge}`}>{ui.label}</span>
          <span className="text-base font-extrabold text-green-950">{money(o.total)}</span>
        </div>
      </div>

      {/* Item chips */}
      <div className="mt-4 flex items-center gap-2">
        {shown.map((i, idx) => (
          <ItemChip key={`${i.id}-${idx}`} item={i} />
        ))}
        {extra > 0 && (
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-green-50 text-sm font-bold text-green-800">
            +{extra}
          </span>
        )}
        <p className="ml-2 text-sm text-green-900/70">
          {itemCount} {itemCount === 1 ? "item" : "items"}
        </p>
      </div>

      {/* Tracker (cancelled me nahi) */}
      {o.status !== "cancelled" ? (
        <Tracker stage={o.stage} />
      ) : (
        <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          This order was cancelled{o.cancelledAt ? ` on ${fmtDate(o.cancelledAt)}` : ""}. {paymentNote(o)}.
        </p>
      )}

      {cancelError && (
        <p role="alert" className="mt-3 rounded-xl bg-red-50 px-4 py-2 text-xs font-semibold text-red-700">
          {cancelError}
        </p>
      )}

      {/* Actions */}
      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-green-100 pt-4">
        <button
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex items-center gap-1 text-sm font-semibold text-green-700 underline-offset-2 hover:underline"
        >
          {open ? "Hide details" : "View details"}
          <motion.span animate={{ rotate: open ? 180 : 0 }} className="block">
            <HiOutlineChevronDown size={16} />
          </motion.span>
        </button>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {canCancel && !confirming && (
            <motion.button
              onClick={() => {
                setCancelError("");
                setConfirming(true);
              }}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              transition={SPRING}
              className="rounded-full border-2 border-red-200 px-4 py-1.5 text-xs font-bold text-red-600 transition-colors hover:bg-red-600 hover:text-white"
            >
              CANCEL ORDER
            </motion.button>
          )}

          {canCancel && confirming && (
            <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="flex items-center gap-2">
              <span className="text-xs font-semibold text-green-950">Cancel this order?</span>
              <button
                onClick={handleCancel}
                disabled={cancelling}
                className="flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {cancelling && (
                  <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                )}
                {cancelling ? "Cancelling…" : "Yes, cancel"}
              </button>
              <button
                onClick={() => setConfirming(false)}
                disabled={cancelling}
                className="rounded-full border border-green-200 px-3 py-1.5 text-xs font-bold text-green-900 hover:bg-green-50 disabled:opacity-60"
              >
                Keep
              </button>
            </motion.div>
          )}

          {(o.status === "delivered" || o.status === "cancelled") && (
            <motion.button
              onClick={handleReorder}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              transition={SPRING}
              className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold text-white transition-colors ${
                reordered ? "bg-emerald-500" : "bg-green-800 hover:bg-green-700"
              }`}
            >
              {reordered ? <HiCheck size={14} /> : <HiOutlineArrowPath size={14} />}
              {reordered ? "ADDED TO CART" : "BUY AGAIN"}
            </motion.button>
          )}
        </div>
      </div>

      {/* Details */}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="overflow-hidden"
          >
            <ul className="mt-4 divide-y divide-green-100 rounded-xl bg-green-50/60 px-4">
              {o.items.map((i, idx) => (
                <li key={`${i.id}-${idx}`} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-green-950">{i.name}</span>
                    <span className="text-xs text-green-900/60">
                      {i.size} · {money(i.price)} × {i.qty}
                    </span>
                  </span>
                  <span className="shrink-0 font-bold text-green-950">{money(i.price * i.qty)}</span>
                </li>
              ))}
            </ul>

            <dl className="mt-3 space-y-1.5 text-sm">
              <div className="flex justify-between text-green-900/80">
                <dt>Subtotal</dt>
                <dd>{money(o.subtotal)}</dd>
              </div>
              <div className="flex justify-between text-green-900/80">
                <dt>Shipping</dt>
                <dd className={o.shipping === 0 ? "font-semibold text-green-700" : ""}>
                  {o.shipping === 0 ? "FREE" : money(o.shipping)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-green-100 pt-2 font-bold text-green-950">
                <dt>Total</dt>
                <dd>{money(o.total)}</dd>
              </div>
            </dl>

            <p className="mt-3 text-xs font-medium text-green-900/70">💳 {paymentNote(o)}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  );
}

/* ---------- Loading skeleton ---------- */
function OrderSkeleton() {
  return (
    <li className="animate-pulse rounded-2xl border border-white bg-white/90 p-5 shadow-md">
      <div className="flex justify-between">
        <div className="space-y-2">
          <div className="h-4 w-28 rounded bg-green-100" />
          <div className="h-3 w-36 rounded bg-green-50" />
        </div>
        <div className="h-6 w-24 rounded-full bg-green-100" />
      </div>
      <div className="mt-4 flex gap-2">
        <div className="h-12 w-12 rounded-xl bg-green-50" />
        <div className="h-12 w-12 rounded-xl bg-green-50" />
      </div>
      <div className="mt-5 h-8 rounded bg-green-50" />
    </li>
  );
}

/* ---------- Orders section ---------- */
export default function OrdersSection() {
  const { status, orders, counts, spent, error, reload, cancel, reorder } = useOrders();
  const [filter, setFilter] = useState<Filter>("all");

  const list = orders.filter((o) =>
    filter === "all" ? true : filter === "active" ? isActive(o.status) : o.status === filter
  );

  const stats = [
    { label: "Total orders", value: String(counts.all), icon: <HiOutlineClipboardDocumentList /> },
    { label: "In progress", value: String(counts.active), icon: <HiOutlineTruck /> },
    { label: "Delivered", value: String(counts.delivered), icon: <HiOutlineCheckCircle /> },
    { label: "Total spent", value: money(spent), icon: <HiOutlineCurrencyRupee /> },
  ];

  const tabs: { id: Filter; label: string; count: number }[] = [
    { id: "all", label: "All", count: counts.all },
    { id: "active", label: "In progress", count: counts.active },
    { id: "delivered", label: "Delivered", count: counts.delivered },
    { id: "cancelled", label: "Cancelled", count: counts.cancelled },
  ];

  const emptyText: Record<Filter, string> = {
    all: "You haven't placed any orders yet.",
    active: "No orders in progress right now.",
    delivered: "No delivered orders yet.",
    cancelled: "No cancelled orders.",
  };

  return (
    <section id="orders" aria-label="My orders" className="mt-14 scroll-mt-24">
      <motion.div
        variants={{ hidden: {}, show: { transition: { staggerChildren: 0.08 } } }}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, amount: 0.1 }}
      >
        <motion.div variants={rise}>
          <h2 className="text-2xl font-bold text-green-950 md:text-3xl">My Orders</h2>
          <p className="mt-1 text-sm text-green-900/70">Track your orders and see your order history</p>
          <span className="mt-3 block h-1 w-14 rounded-full bg-linear-to-r from-green-700 to-amber-400" />
        </motion.div>

        {/* Stats */}
        <motion.ul variants={rise} className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map((s) => (
            <motion.li
              key={s.label}
              whileHover={{ y: -4, scale: 1.03 }}
              transition={SPRING}
              className="flex items-center gap-3 rounded-2xl border border-white bg-white/90 p-4 shadow-md backdrop-blur-sm"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-green-50 text-2xl text-green-700 ring-1 ring-green-200">
                {s.icon}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-lg font-extrabold text-green-950">
                  {status === "ready" ? s.value : "…"}
                </span>
                <span className="block text-xs text-green-900/60">{s.label}</span>
              </span>
            </motion.li>
          ))}
        </motion.ul>

        {/* Filter tabs */}
        <motion.div variants={rise} role="tablist" className="mt-6 flex gap-2 overflow-x-auto pb-1 scrollbar-none">
          {tabs.map((t) => {
            const on = filter === t.id;
            return (
              <button
                key={t.id}
                role="tab"
                aria-selected={on}
                onClick={() => setFilter(t.id)}
                className={`relative shrink-0 rounded-full border-2 px-4 py-2 text-sm font-semibold transition-colors ${
                  on
                    ? "border-green-800 bg-green-800 text-white"
                    : "border-green-200 bg-white/80 text-green-900 hover:border-green-400"
                }`}
              >
                {t.label}
                <span
                  className={`ml-2 rounded-full px-2 py-0.5 text-xs ${on ? "bg-white/25" : "bg-green-100 text-green-800"}`}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </motion.div>
      </motion.div>

      {/* Error (pehli baar load fail hua) */}
      {status === "error" && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700">
          <span>{error || "Could not load your orders."}</span>
          <button
            onClick={reload}
            className="rounded-full bg-red-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-red-700"
          >
            TRY AGAIN
          </button>
        </div>
      )}

      {/* Orders list */}
      <ul className="mt-6 space-y-4">
        {status === "loading" ? (
          <>
            <OrderSkeleton />
            <OrderSkeleton />
          </>
        ) : (
          status === "ready" && (
            <AnimatePresence mode="popLayout" initial={false}>
              {list.length === 0 ? (
                <motion.li
                  key="empty"
                  layout
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="rounded-2xl border border-white bg-white/90 p-10 text-center shadow-md backdrop-blur-sm"
                >
                  <span className="text-5xl">📦</span>
                  <p className="mt-3 text-sm font-semibold text-green-950">{emptyText[filter]}</p>
                </motion.li>
              ) : (
                list.map((o) => <OrderCard key={o.id} o={o} onCancel={cancel} onReorder={reorder} />)
              )}
            </AnimatePresence>
          )
        )}
      </ul>
    </section>
  );
}