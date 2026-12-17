/**
 * FILE PATH: app/api/products/route.ts
 * Public: NO login needed (this is what the website pages call).
 *
 * GET /api/products   -> products visitors can buy (hidden products are never returned)
 *     query: q (search the name), category (product type slug or id, or "all"),
 *            sort (newest / price_asc / price_desc / rating / name),
 *            inStock (true = only products that are in stock), minPrice, maxPrice, page, limit
 */
import { connection } from "next/server";
import type { SortOrder } from "mongoose";
import { connectDB } from "@/lib/db";
import { fail, ok, serverError } from "@/lib/http";
import { categoryInfoFor, isSlug, serializePublicProduct } from "@/lib/publicProducts";
import Category from "@/models/Category";
import Product from "@/models/Product";

const SORTS: Record<string, Record<string, SortOrder>> = {
  newest: { createdAt: -1, _id: -1 },
  price_asc: { price: 1, _id: 1 },
  price_desc: { price: -1, _id: 1 },
  rating: { rating: -1, createdAt: -1, _id: -1 },
  name: { name: 1, _id: 1 },
};

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** "250" -> 250. Anything that is not a plain number from 0 to 10,000,000 -> null. */
const amount = (v: string) => (/^\d{1,8}(\.\d{1,2})?$/.test(v) ? Number(v) : null);

export async function GET(request: Request) {
  await connection(); // always run per request, never at build time (Next.js 16 Cache Components)
  try {
    const params = new URL(request.url).searchParams;
    const filter: Record<string, unknown> = { active: true }; // hidden products are invisible to visitors

    const q = (params.get("q") ?? "").trim();
    if (q.length > 60) return fail("Search text is too long");
    if (q) filter.name = { $regex: escapeRegex(q), $options: "i" };

    if (params.get("inStock")) {
      if (params.get("inStock") !== "true" && params.get("inStock") !== "false") return fail("inStock must be true or false");
      if (params.get("inStock") === "true") filter.stock = { $gt: 0 };
    }

    const price: Record<string, number> = {};
    for (const [key, op] of [["minPrice", "$gte"], ["maxPrice", "$lte"]] as const) {
      const raw = params.get(key);
      if (raw === null) continue;
      const n = amount(raw);
      if (n === null) return fail(`${key} must be a number`);
      price[op] = n;
    }
    if (price.$gte !== undefined && price.$lte !== undefined && price.$gte > price.$lte) return fail("minPrice cannot be more than maxPrice");
    if (Object.keys(price).length) filter.price = price;

    const sort = SORTS[params.get("sort") ?? "newest"];
    if (!sort) return fail(`sort must be one of: ${Object.keys(SORTS).join(", ")}`);

    const page = Number(params.get("page") ?? 1);
    const limit = Number(params.get("limit") ?? 12);
    if (!Number.isInteger(page) || page < 1) return fail("page must be a whole number, 1 or more");
    if (!Number.isInteger(limit) || limit < 1 || limit > 60) return fail("limit must be a whole number from 1 to 60");

    await connectDB();

    // A product type page: /collections/<slug>. "all" (or no category) means every product.
    let categoryInfo = null;
    const categoryParam = (params.get("category") ?? "").trim();
    if (categoryParam && categoryParam.toLowerCase() !== "all") {
      const byId = /^[a-f0-9]{24}$/i.test(categoryParam); // a product type id, otherwise its slug
      if (!byId && !isSlug(categoryParam)) return fail("Invalid product type");
      const cat = await Category.findOne(byId ? { _id: categoryParam } : { slug: categoryParam.toLowerCase() }).lean();
      if (!cat) return fail("Product type not found", 404);
      filter.category = cat._id;
      categoryInfo = { id: String(cat._id), name: cat.name, slug: cat.slug, href: cat.href, emoji: cat.emoji, image: cat.image ?? "" };
    }

    const [total, found] = await Promise.all([
      Product.countDocuments(filter),
      Product.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);
    const categories = await categoryInfoFor(found);

    return ok({
      products: found.map((p) => serializePublicProduct(p, categories)),
      category: categoryInfo, // the product type being browsed, or null
      pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (err) {
    return serverError(err);
  }
}