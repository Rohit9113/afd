"use client";

/**
 * FILE PATH: components/LiveProductSection.tsx
 *
 * A row of products on the home page. They come from the server (GET /api/products), so whatever the admin
 * adds, edits or hides in Admin -> Products shows here. Hidden products never reach the page.
 * "Most Loved Picks" = the best rated products (sort="rating"). Change sort / limit / category with props.
 */
import type { ProductQuery } from "@/hooks/useProducts";
import { useProducts } from "@/hooks/useProducts";
import ProductSection from "./ProductSection";
import SectionBg from "./SectionBg";

type Props = { title: string; subtitle?: string; href: string } & ProductQuery;

export default function LiveProductSection({ title, subtitle, href, sort = "rating", limit = 12, category, q, inStock }: Props) {
  const { status, products } = useProducts({ sort, limit, category, q, inStock });

  // Server down or no products: show nothing (same as before when the list was empty)
  if (status === "error" || (status === "ready" && products.length === 0)) return null;

  if (status === "loading") return <ProductsSkeleton />;

  return <ProductSection title={title} subtitle={subtitle} products={products} href={href} />;
}

/** Grey placeholder cards while the first request is running (keeps the page from jumping) */
function ProductsSkeleton() {
  return (
    <section className="relative overflow-hidden" aria-busy="true" aria-label="Loading products">
      <SectionBg />
      <div className="relative mx-auto max-w-7xl px-4 py-12">
        <div className="mb-4 h-8 w-56 animate-pulse rounded-lg bg-green-900/10" />
        <div className="flex gap-5 overflow-hidden px-1 pb-8 pt-4">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="w-64 shrink-0 rounded-2xl border bg-white p-3 shadow-md">
              <div className="h-52 animate-pulse rounded-xl bg-green-900/10" />
              <div className="mt-3 h-10 animate-pulse rounded bg-green-900/10" />
              <div className="mt-3 h-5 w-24 animate-pulse rounded bg-green-900/10" />
              <div className="mt-4 h-9 animate-pulse rounded-full bg-green-900/10" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}