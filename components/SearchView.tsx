"use client";

/**
 * FILE PATH: components/SearchView.tsx
 * Isko use karta hai: app/search/page.tsx
 *
 * Real API: GET /api/products?q=...&sort=...&page=...&limit=24 (naam mein search)
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { HiOutlineMagnifyingGlass } from "react-icons/hi2";
import { callApi } from "@/lib/api";
import { toProduct } from "@/hooks/useProducts";
import { useCategories } from "@/hooks/useCategories";
import type { Product } from "@/data/products";
import ProductCard from "./ProductCard";
import SectionBg from "./SectionBg";

const EASE = [0.22, 1, 0.36, 1] as const;
const SPRING = { type: "spring" as const, stiffness: 400, damping: 17 };
const MotionLink = motion.create(Link);
const LIMIT = 24;

type Sort = "rating" | "newest" | "price_asc" | "price_desc" | "name";
const SORTS: { value: Sort; label: string }[] = [
  { value: "rating", label: "Top rated" },
  { value: "newest", label: "Newest" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
  { value: "name", label: "Name: A to Z" },
];

type ApiProduct = Parameters<typeof toProduct>[0];
type ApiResponse = { products: ApiProduct[]; pagination?: { page: number; limit: number; total: number; pages: number } };
type Result = { key: string; products: Product[]; total: number; pages: number; error: string };

/* ?q= badalte hi sab naye sire se shuru (page 1, naya sort) */
export default function SearchView() {
  const q = (useSearchParams().get("q") ?? "").trim();
  return <Search key={q} q={q} />;
}

function Search({ q }: { q: string }) {
  const router = useRouter();
  const { categories } = useCategories();
  const [input, setInput] = useState(q);
  const [sort, setSort] = useState<Sort>("rating");
  const [page, setPage] = useState(1);
  const [tick, setTick] = useState(0);
  const [result, setResult] = useState<Result | null>(null);

  const idle = q === "";
  const qs = new URLSearchParams({ q, sort, page: String(page), limit: String(LIMIT) }).toString();
  const reqKey = `${qs}|${tick}`;
  const loading = !idle && result?.key !== reqKey;
  const reload = () => setTick((t) => t + 1);

  useEffect(() => {
    if (!q) return;
    let cancelled = false;
    void callApi<ApiResponse>(`/api/products?${qs}`).then((res) => {
      if (cancelled) return;
      if (res.ok) {
        const list = Array.isArray(res.data.products) ? res.data.products : [];
        const pg = res.data.pagination;
        setResult({ key: reqKey, products: list.map(toProduct), total: pg?.total ?? list.length, pages: pg?.pages ?? 1, error: "" });
      } else {
        // Purani list screen par rehne do, bas error dikhao
        setResult((prev) => ({ key: reqKey, products: prev?.products ?? [], total: prev?.total ?? 0, pages: prev?.pages ?? 1, error: res.error }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [q, qs, reqKey]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next = input.trim();
    if (!next || next === q) return;
    router.push(`/search?q=${encodeURIComponent(next)}`);
  };

  const goPage = (p: number) => {
    setPage(p);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const products = result?.products ?? [];
  const total = result?.total ?? 0;
  const pages = result?.pages ?? 1;
  const firstLoad = !idle && result === null;

  return (
    <main className="relative min-h-[70vh] overflow-hidden py-10 md:py-14">
      <SectionBg />

      <div className="relative mx-auto max-w-7xl px-4">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }}>
          <h1 className="text-3xl font-bold text-green-950 md:text-4xl">{idle ? "Search" : `Results for “${q}”`}</h1>
          {!idle && result && !result.error && (
            <p className="mt-1 text-sm text-green-900/70">
              {total} {total === 1 ? "product" : "products"} found
            </p>
          )}
          <span className="mt-2 block h-1 w-16 rounded-full bg-linear-to-r from-green-700 to-amber-400" />

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <form
              onSubmit={submit}
              role="search"
              className="flex w-full max-w-xl items-center gap-2 rounded-full border border-green-200 bg-white px-4 py-2 focus-within:border-green-700 focus-within:ring-4 focus-within:ring-green-700/10"
            >
              <HiOutlineMagnifyingGlass className="shrink-0 text-lg text-gray-400" />
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                maxLength={60}
                placeholder="Search ghee, atta, oils..."
                aria-label="Search products"
                className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-gray-400"
              />
              <button type="submit" className="rounded-full bg-green-800 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-green-700 active:scale-95">
                Search
              </button>
            </form>

            {!idle && (
              <label className="ml-auto flex items-center gap-2 text-sm font-semibold text-green-950">
                Sort by
                <select
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value as Sort);
                    setPage(1);
                  }}
                  className="rounded-xl border border-green-200 bg-white px-3 py-2 text-sm font-medium outline-none focus:border-green-700 focus:ring-4 focus:ring-green-700/10"
                >
                  {SORTS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </motion.div>

        {idle ? (
          /* ---------- Kuch search nahi kiya ---------- */
          <div className="mx-auto mt-10 max-w-lg rounded-3xl border border-white bg-white/90 p-10 text-center shadow-xl backdrop-blur-sm">
            <span className="text-6xl">🔎</span>
            <h2 className="mt-4 text-xl font-bold text-green-950">What are you looking for?</h2>
            <p className="mt-1 text-sm text-green-900/70">Type a product name above, or browse by type.</p>
            {categories.length > 0 && (
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {categories.map((c) => (
                  <Link key={c.id} href={c.href} className="rounded-full border-2 border-green-200 bg-white px-4 py-1.5 text-sm font-semibold text-green-900 hover:border-green-400">
                    {c.name}
                  </Link>
                ))}
              </div>
            )}
          </div>
        ) : firstLoad ? (
          <div className="mt-8 grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] justify-items-center gap-6" aria-busy="true" aria-label="Searching">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="h-96 w-64 animate-pulse rounded-2xl bg-white/70" />
            ))}
          </div>
        ) : (
          <>
            {result?.error && (
              <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                {result.error}{" "}
                <button onClick={reload} className="font-bold underline">
                  Try again
                </button>
              </p>
            )}

            {products.length === 0 && !result?.error ? (
              <div className="mx-auto mt-8 max-w-lg rounded-3xl border border-white bg-white/90 p-10 text-center shadow-xl backdrop-blur-sm">
                <span className="text-6xl">🔍</span>
                <h2 className="mt-4 text-xl font-bold text-green-950">No products found</h2>
                <p className="mt-1 text-sm text-green-900/70">Nothing matches “{q}”. Try a different word, or see everything we have.</p>
                <MotionLink
                  href="/collections/all"
                  whileHover={{ scale: 1.06 }}
                  whileTap={{ scale: 0.95 }}
                  transition={SPRING}
                  className="mt-6 inline-block rounded-full bg-green-800 px-8 py-3 text-sm font-bold text-white shadow-lg transition-colors hover:bg-green-700"
                >
                  SHOP ALL PRODUCTS
                </MotionLink>
              </div>
            ) : (
              <>
                <motion.ul
                  key={`${q}-${sort}-${page}`}
                  initial="hidden"
                  animate="show"
                  variants={{ hidden: {}, show: { transition: { staggerChildren: 0.06 } } }}
                  aria-busy={loading}
                  className={`mt-8 grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] justify-items-center gap-6 pb-6 pt-2 transition-opacity ${loading ? "opacity-60" : ""}`}
                >
                  {products.map((p) => (
                    <motion.li key={p.id} variants={{ hidden: { opacity: 0, y: 24 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } } }}>
                      <ProductCard p={p} />
                    </motion.li>
                  ))}
                </motion.ul>

                {pages > 1 && (
                  <nav aria-label="Pagination" className="mt-2 flex items-center justify-center gap-3 pb-4">
                    <button
                      onClick={() => goPage(page - 1)}
                      disabled={page <= 1 || loading}
                      className="rounded-full border-2 border-green-200 bg-white px-5 py-2 text-sm font-semibold text-green-900 transition-colors hover:border-green-400 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <span className="text-sm font-semibold text-green-950">
                      Page {page} of {pages}
                    </span>
                    <button
                      onClick={() => goPage(page + 1)}
                      disabled={page >= pages || loading}
                      className="rounded-full border-2 border-green-200 bg-white px-5 py-2 text-sm font-semibold text-green-900 transition-colors hover:border-green-400 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Next
                    </button>
                  </nav>
                )}
              </>
            )}
          </>
        )}
      </div>
    </main>
  );
}