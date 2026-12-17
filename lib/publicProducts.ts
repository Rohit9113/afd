/**
 * FILE PATH: lib/publicProducts.ts
 *
 * Shared by the PUBLIC (no login) product APIs. A visitor only ever gets what the website needs:
 * the exact stock number, timestamps and the "active" flag are never sent.
 */
import { COLOR_VALUES, LOW_STOCK_LIMIT } from "./constants";
import Category from "@/models/Category";

type RawProduct = {
  _id: unknown;
  name: string;
  size: string;
  price: number;
  oldPrice?: number | null;
  stock: number;
  category?: unknown;
  badge?: string | null;
  rating?: number | null;
  emoji: string;
  color?: string | null;
  image?: string | null;
};

export type CategoryInfo = { id: string; name: string; slug: string; href: string; emoji: string; image: string };

/** Looks up the product type (name, slug, link) of many products in ONE query. */
export async function categoryInfoFor(products: RawProduct[]): Promise<Map<string, CategoryInfo>> {
  const ids = [...new Set(products.map((p) => (p.category ? String(p.category) : "")).filter(Boolean))];
  if (ids.length === 0) return new Map();
  const found = await Category.find({ _id: { $in: ids } }).lean();
  return new Map(found.map((c) => [String(c._id), { id: String(c._id), name: c.name, slug: c.slug, href: c.href, emoji: c.emoji, image: c.image ?? "" }]));
}

export function serializePublicProduct(p: RawProduct, categories: Map<string, CategoryInfo>) {
  const oldPrice = p.oldPrice && p.oldPrice > p.price ? p.oldPrice : null;
  return {
    id: String(p._id),
    name: p.name,
    size: p.size,
    price: p.price,
    oldPrice,
    discountPercent: oldPrice ? Math.round(((oldPrice - p.price) / oldPrice) * 100) : 0,
    image: p.image ?? "",
    emoji: p.emoji,
    color: p.color ?? COLOR_VALUES[0],
    badge: p.badge ?? "",
    rating: p.rating ?? 0,
    inStock: p.stock > 0,
    lowStock: p.stock > 0 && p.stock <= LOW_STOCK_LIMIT, // "Only a few left"
    category: p.category ? (categories.get(String(p.category)) ?? null) : null,
  };
}

/** A product type page address: "ghee", "pure-cow-ghee" ... */
export const isSlug = (v: string) => /^[a-z0-9-]{1,80}$/i.test(v);