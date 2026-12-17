/**
 * FILE PATH: app/api/admin/products/route.ts
 * Auth:      header "Authorization: Bearer <admin token>" (required)
 *
 * GET  /api/admin/products   -> list (search, filters, sort, pages)
 *      query: q, category (id or "none"), active (true/false), stock (out/low/in),
 *             sort (newest/oldest/name/price_asc/price_desc/stock_asc/stock_desc), page, limit
 * POST /api/admin/products   -> create a product
 */
import { connection } from "next/server";
import type { SortOrder } from "mongoose";
import { connectDB } from "@/lib/db";
import { LOW_STOCK_LIMIT } from "@/lib/constants";
import { fail, ok, readJson, serverError } from "@/lib/http";
import { categoryNames, firstProblem, parseProduct, serializeProduct } from "@/lib/products";
import { getCurrentAdmin } from "@/lib/session";
import { isObjectId } from "@/lib/validate";
import Product from "@/models/Product";

const notLoggedIn = () => fail("No admin is logged in. Please log in.", 401, { loggedIn: false });

const SORTS: Record<string, Record<string, SortOrder>> = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  name: { name: 1, _id: 1 },
  price_asc: { price: 1, _id: 1 },
  price_desc: { price: -1, _id: 1 },
  stock_asc: { stock: 1, _id: 1 },
  stock_desc: { stock: -1, _id: 1 },
};

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function GET(request: Request) {
  await connection(); // always run per request, never at build time (Next.js 16 Cache Components)
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return notLoggedIn();

    const params = new URL(request.url).searchParams;
    const filter: Record<string, unknown> = {};

    const q = (params.get("q") ?? "").trim();
    if (q.length > 60) return fail("Search text is too long");
    if (q) filter.name = { $regex: escapeRegex(q), $options: "i" };

    const category = params.get("category");
    if (category) {
      if (category === "none") filter.category = null;
      else if (isObjectId(category)) filter.category = category;
      else return fail("Invalid product type");
    }

    const active = params.get("active");
    if (active) {
      if (active !== "true" && active !== "false") return fail("active must be true or false");
      filter.active = active === "true";
    }

    const stock = params.get("stock");
    if (stock) {
      if (stock === "out") filter.stock = 0;
      else if (stock === "low") filter.stock = { $lte: LOW_STOCK_LIMIT };
      else if (stock === "in") filter.stock = { $gt: 0 };
      else return fail("stock must be out, low or in");
    }

    const sortName = params.get("sort") ?? "newest";
    const sort = SORTS[sortName];
    if (!sort) return fail(`sort must be one of: ${Object.keys(SORTS).join(", ")}`);

    const page = Number(params.get("page") ?? 1);
    const limit = Number(params.get("limit") ?? 20);
    if (!Number.isInteger(page) || page < 1) return fail("page must be a whole number, 1 or more");
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) return fail("limit must be a whole number from 1 to 100");

    await connectDB();
    const [total, found] = await Promise.all([
      Product.countDocuments(filter),
      Product.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);
    const names = await categoryNames(found);

    return ok({
      products: found.map((p) => serializeProduct(p, names)),
      pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (err) {
    return serverError(err);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return notLoggedIn();

    const body = await readJson(request);
    if (!body) return fail("Invalid request");

    const { set, fields } = await parseProduct(body);
    if (Object.keys(fields).length) return fail(firstProblem(fields), 400, { fields });

    const product = await Product.create(set);
    const names = await categoryNames([product]);

    return ok({ message: "Product created", product: serializeProduct(product, names) }, 201);
  } catch (err) {
    return serverError(err);
  }
}