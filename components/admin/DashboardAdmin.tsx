"use client";

/**
 * FILE PATH: components/admin/DashboardAdmin.tsx
 * Page: /admin/dashboard
 *
 * Real API: GET /api/admin/dashboard (counts + "Needs attention" low-stock list).
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  HiOutlineChatBubbleLeftRight,
  HiOutlineCube,
  HiOutlineEnvelope,
  HiOutlineMegaphone,
  HiOutlineSparkles,
  HiOutlineTag,
} from "react-icons/hi2";
import type { IconType } from "react-icons";
import { adminApi } from "@/data/admin";
import { PageHeader, btnGhost } from "./ui";

/* ---------- Server data ---------- */
type Dashboard = {
  stats: {
    products: { total: number; visible: number; hidden: number };
    categories: number;
    experience: number;
    reviews: number;
    announcements: { total: number; active: number };
    subscribers: number;
  };
  lowStockLimit: number;
  needsAttention: {
    total: number;
    items: { id: string; name: string; stock: number; status: "out_of_stock" | "low_stock" }[];
  };
};

type State =
  | { status: "loading" }
  | { status: "error"; error: string }
  | { status: "ready"; data: Dashboard };

/* ---------- UI ---------- */
function Stat({ icon: Icon, label, value, note, href }: { icon: IconType; label: string; value: number; note?: string; href: string }) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-4 rounded-2xl border border-green-100 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
    >
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-green-50 text-2xl text-green-700 ring-1 ring-green-200 transition group-hover:bg-green-700 group-hover:text-white">
        <Icon />
      </span>
      <span className="min-w-0">
        <span className="block text-2xl font-extrabold text-green-950">{value}</span>
        <span className="block text-sm font-semibold text-green-900/80">{label}</span>
        {note && <span className="block text-xs text-green-900/60">{note}</span>}
      </span>
    </Link>
  );
}

function SkeletonCard() {
  return <div className="h-24 animate-pulse rounded-2xl border border-green-100 bg-white" />;
}

export default function DashboardAdmin() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [tick, setTick] = useState(0); // "Try again" bumps this

  useEffect(() => {
    let cancelled = false;
    void adminApi<Dashboard>("/api/admin/dashboard").then((res) => {
      if (cancelled) return;
      if (res.ok) setState({ status: "ready", data: res.data });
      else setState({ status: "error", error: res.error });
    });
    return () => {
      cancelled = true;
    };
  }, [tick]);

  const retry = () => {
    setState({ status: "loading" });
    setTick((t) => t + 1);
  };

  return (
    <>
      <PageHeader title="Welcome back 👋" subtitle="A quick look at your website content. Changes you make here show on the website right away." />

      {state.status === "loading" && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="Loading dashboard">
            {Array.from({ length: 6 }, (_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
          <div className="mt-8 h-40 animate-pulse rounded-2xl border border-green-100 bg-white" />
        </>
      )}

      {state.status === "error" && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="text-sm font-semibold text-red-700">{state.error}</p>
          <button onClick={retry} className={`${btnGhost} mt-4`}>
            Try again
          </button>
        </div>
      )}

      {state.status === "ready" && <Loaded data={state.data} />}
    </>
  );
}

function Loaded({ data }: { data: Dashboard }) {
  const { stats, needsAttention, lowStockLimit } = data;
  const extra = needsAttention.total - needsAttention.items.length;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Stat
          icon={HiOutlineCube}
          label="Products"
          value={stats.products.total}
          note={`${stats.products.visible} visible on website${stats.products.hidden ? `, ${stats.products.hidden} hidden` : ""}`}
          href="/admin/products"
        />
        <Stat icon={HiOutlineTag} label="Product types" value={stats.categories} href="/admin/categories" />
        <Stat icon={HiOutlineSparkles} label="Brand experience cards" value={stats.experience} href="/admin/experience" />
        <Stat icon={HiOutlineChatBubbleLeftRight} label="Customer reviews" value={stats.reviews} href="/admin/reviews" />
        <Stat
          icon={HiOutlineMegaphone}
          label="Announcements"
          value={stats.announcements.total}
          note={`${stats.announcements.active} active`}
          href="/admin/announcements"
        />
        <Stat icon={HiOutlineEnvelope} label="Newsletter subscribers" value={stats.subscribers} href="/admin/newsletter" />
      </div>

      <section className="mt-8 rounded-2xl border border-green-100 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-green-950">Needs attention</h3>
            <p className="text-xs text-green-900/60">Out of stock, or {lowStockLimit} or fewer left</p>
          </div>
          <Link href="/admin/products" className="text-sm font-semibold text-green-700 underline-offset-2 hover:underline">
            Manage products
          </Link>
        </div>

        {needsAttention.items.length === 0 ? (
          <p className="mt-3 text-sm text-green-900/70">All products are well stocked. 🎉</p>
        ) : (
          <>
            <ul className="mt-3 divide-y divide-green-100">
              {needsAttention.items.map((p) => {
                const out = p.status === "out_of_stock" || p.stock <= 0;
                return (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span className="min-w-0 truncate font-medium text-green-950">{p.name}</span>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        out ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {out ? "Out of stock" : `${p.stock} left`}
                    </span>
                  </li>
                );
              })}
            </ul>
            {extra > 0 && <p className="mt-3 text-xs font-semibold text-green-900/70">and {extra} more. See all in Products.</p>}
          </>
        )}
      </section>
    </>
  );
}