"use client";

/**
 * FILE PATH: components/CollectionView.tsx
 * Isko use karta hai: app/collections/[slug]/page.tsx
 *
 * Shop page (/collections/all) aur har product type ka page (/collections/ghee ...).
 * Real API: GET /api/products (category, sort, page, limit) + GET /api/categories (chips).
 */
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "motion/react";
import { HiOutlineArrowRight } from "react-icons/hi2";
import { assetUrl, callApi } from "@/lib/api";
import { toProduct } from "@/hooks/useProducts";
import { useCategories } from "@/hooks/useCategories";
import type { Product } from "@/data/products";
import ProductCard from "./ProductCard";
import SectionBg from "./SectionBg";

const EASE = [0.22, 1, 0.36, 1] as const;
const SPRING = { type: "spring" as const, stiffness: 400, damping: 17 };
const MotionLink = motion.create(Link);

const LIMIT = 24;

// In slugs par saare products dikhte hain
const ALL_SLUGS = ["all", "best-sellers"];

type Sort = "newest" | "rating" | "price_asc" | "price_desc" | "name";

const SORTS: { value: Sort; label: string }[] = [
  { value: "newest", label: "Newest" },
  { value: "rating", label: "Top rated" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
  { value: "name", label: "Name: A to Z" },
];

type ApiProduct = Parameters<typeof toProduct>[0];
type ApiCategory = { id: string; name: string; slug: string; href: string; emoji: string; image: string };
type ApiResponse = {
  products: ApiProduct[];
  category: ApiCategory | null;
  pagination?: { page: number; limit: number; total: number; pages: number };
};

type Result = {
  key: string;
  products: Product[];
  category: ApiCategory | null;
  total: number;
  pages: number;
  notFound: boolean;
  error: string;
};

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

/* slug badalte hi sab kuch naye sire se shuru (page 1, naya sort) */
export default function CollectionView({ slug }: { slug: string }) {
  return <Collection key={slug} slug={slug} />;
}

function Collection({ slug }: { slug: string }) {
  const key = safeDecode(slug).toLowerCase();
  const isAll = ALL_SLUGS.includes(key);

  const [sort, setSort] = useState<Sort>(key === "best-sellers" ? "rating" : "newest");
  const [page, setPage] = useState(1);
  const [tick, setTick] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const { categories } = useCategories();

  const qs = new URLSearchParams({ category: isAll ? "all" : key, sort, page: String(page), limit: String(LIMIT) }).toString();
  const reqKey = `${qs}|${tick}`;
  const loading = result?.key !== reqKey;
  const reload = () => setTick((t) => t + 1);

  useEffect(() => {
    let cancelled = false;
    void callApi<ApiResponse>(`/api/products?${qs}`).then((res) => {
      if (cancelled) return;
      if (res.ok) {
        const list = Array.isArray(res.data.products) ? res.data.products : [];
        const pg = res.data.pagination;
        setResult({
          key: reqKey,
          products: list.map(toProduct),
          category: res.data.category ?? null,
          total: pg?.total ?? list.length,
          pages: pg?.pages ?? 1,
          notFound: false,
          error: "",
        });
      } else if (res.status === 404 || res.status === 400) {
        // Ye product type hai hi nahi (ya slug galat hai)
        setResult({ key: reqKey, products: [], category: null, total: 0, pages: 1, notFound: true, error: "" });
      } else {
        // Purani list screen par rehne do, bas error dikhao
        setResult((prev) => ({
          key: reqKey,
          products: prev?.products ?? [],
          category: prev?.category ?? null,
          total: prev?.total ?? 0,
          pages: prev?.pages ?? 1,
          notFound: false,
          error: res.error,
        }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [reqKey, qs]);

  const products = result?.products ?? [];
  const category = result?.category ?? null;
  const notFound = result?.notFound === true;
  const total = result?.total ?? 0;
  const pages = result?.pages ?? 1;
  const allCount = categories.reduce((sum, c) => sum + c.productCount, 0);

  const title = category ? category.name : key === "best-sellers" ? "Best Sellers" : "All Products";
  const categoryImage = category?.image ? assetUrl(category.image) : undefined;

  const goPage = (p: number) => {
    setPage(p);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const chip = (active: boolean) =>
    `shrink-0 rounded-full border-2 px-4 py-2 text-sm font-semibold transition-colors ${
      active ? "border-green-800 bg-green-800 text-white" : "border-green-200 bg-white/80 text-green-900 hover:border-green-400"
    }`;

  return (
    <main className="relative min-h-[70vh] overflow-hidden py-10 md:py-14">
      <SectionBg />

      <div className="relative mx-auto max-w-7xl px-4">
        {result === null ? (
          /* ---------- Pehli baar load ho raha hai ---------- */
          <div aria-busy="true" aria-label="Loading products">
            <div className="h-10 w-64 animate-pulse rounded-xl bg-white/70" />
            <div className="mt-6 flex gap-2">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="h-10 w-24 animate-pulse rounded-full bg-white/70" />
              ))}
            </div>
            <div className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] justify-items-center gap-6">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="h-96 w-64 animate-pulse rounded-2xl bg-white/70" />
              ))}
            </div>
          </div>
        ) : notFound ? (
          /* ---------- Collection nahi mila ---------- */
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="mx-auto mt-6 max-w-lg rounded-3xl border border-white bg-white/90 p-10 text-center shadow-xl backdrop-blur-sm"
          >
            <span className="text-6xl">🔍</span>
            <h1 className="mt-4 text-xl font-bold text-green-950">We couldn&apos;t find this collection</h1>
            <p className="mt-1 text-sm text-green-900/70">It may have been removed. Take a look at everything we have.</p>
            <MotionLink
              href="/collections/all"
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.95 }}
              transition={SPRING}
              className="group mt-6 inline-flex items-center gap-2 rounded-full bg-green-800 px-8 py-3 text-sm font-bold text-white shadow-lg transition-colors hover:bg-green-700"
            >
              SHOP ALL PRODUCTS
              <HiOutlineArrowRight className="transition-transform group-hover:translate-x-1" />
            </MotionLink>
          </motion.div>
        ) : (
          <>
            {/* ---------- Heading ---------- */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: EASE }}
              className="flex flex-wrap items-end justify-between gap-4"
            >
              <div className="flex items-center gap-4">
                {category && (
                  <span className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-green-500 text-3xl shadow-md ring-2 ring-white">
                    {categoryImage ? (
                      <Image src={categoryImage} alt="" fill unoptimized sizes="64px" className="object-cover" />
                    ) : (
                      category.emoji
                    )}
                  </span>
                )}
                <div>
                  <h1 className="text-3xl font-bold text-green-950 md:text-4xl">{title}</h1>
                  <p className="mt-1 text-sm text-green-900/70">
                    {total} {total === 1 ? "product" : "products"}
                  </p>
                  <span className="mt-2 block h-1 w-16 rounded-full bg-linear-to-r from-green-700 to-amber-400" />
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm font-semibold text-green-950">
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
            </motion.div>

            {/* ---------- Product types (chips) ---------- */}
            <nav aria-label="Product types" className="mt-6 flex gap-2 overflow-x-auto pb-2 scrollbar-none">
              <Link href="/collections/all" aria-current={isAll ? "page" : undefined} className={chip(isAll)}>
                All
                {allCount > 0 && (
                  <span className={`ml-2 rounded-full px-2 py-0.5 text-xs ${isAll ? "bg-white/25" : "bg-green-100 text-green-800"}`}>{allCount}</span>
                )}
              </Link>
              {categories.map((c) => {
                const active = !isAll && (c.slug === key || c.id.toLowerCase() === key);
                return (
                  <Link key={c.id} href={c.href} aria-current={active ? "page" : undefined} className={chip(active)}>
                    {c.name}
                    <span className={`ml-2 rounded-full px-2 py-0.5 text-xs ${active ? "bg-white/25" : "bg-green-100 text-green-800"}`}>
                      {c.productCount}
                    </span>
                  </Link>
                );
              })}
            </nav>

            {result.error && (
              <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                {result.error}{" "}
                <button onClick={reload} className="font-bold underline">
                  Try again
                </button>
              </p>
            )}

            {/* ---------- Products ---------- */}
            {products.length === 0 ? (
              <div className="mx-auto mt-8 max-w-lg rounded-3xl border border-white bg-white/90 p-10 text-center shadow-xl backdrop-blur-sm">
                <span className="text-6xl">📦</span>
                <h2 className="mt-4 text-xl font-bold text-green-950">No products here yet</h2>
                <p className="mt-1 text-sm text-green-900/70">New products are coming soon. Meanwhile, see our full range.</p>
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
                  key={`${key}-${sort}-${page}`}
                  initial="hidden"
                  animate="show"
                  variants={{ hidden: {}, show: { transition: { staggerChildren: 0.06 } } }}
                  aria-busy={loading}
                  className={`mt-6 grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] justify-items-center gap-6 pb-6 pt-2 transition-opacity ${
                    loading ? "opacity-60" : ""
                  }`}
                >
                  {products.map((p) => (
                    <motion.li
                      key={p.id}
                      variants={{ hidden: { opacity: 0, y: 24 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } } }}
                    >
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