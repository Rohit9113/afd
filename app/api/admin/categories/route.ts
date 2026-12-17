/**
 * FILE PATH: app/api/admin/categories/route.ts
 * Auth:      header "Authorization: Bearer <admin token>" (required)
 *
 * GET  /api/admin/categories   -> all product types, with how many products each one has
 * POST /api/admin/categories   -> create a product type
 */
import { connection } from "next/server";
import { connectDB } from "@/lib/db";
import { firstProblem } from "@/lib/products";
import { parseCategory, serializeCategory } from "@/lib/categories";
import { fail, isDuplicateKeyError, ok, readJson, serverError } from "@/lib/http";
import { getCurrentAdmin } from "@/lib/session";
import Category from "@/models/Category";
import Product from "@/models/Product";

const notLoggedIn = () => fail("No admin is logged in. Please log in.", 401, { loggedIn: false });

export async function GET() {
  await connection(); // always run per request, never at build time (Next.js 16 Cache Components)
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return notLoggedIn();

    await connectDB();
    const [categories, counts, uncategorised] = await Promise.all([
      Category.find().sort({ createdAt: 1, _id: 1 }).lean(), // oldest first = the order they were added
      Product.aggregate<{ _id: unknown; n: number }>([
        { $match: { category: { $ne: null } } },
        { $group: { _id: "$category", n: { $sum: 1 } } },
      ]),
      Product.countDocuments({ category: null }),
    ]);
    const countOf = new Map(counts.map((c) => [String(c._id), c.n]));

    return ok({
      categories: categories.map((c) => serializeCategory(c, countOf.get(String(c._id)) ?? 0)),
      uncategorisedProducts: uncategorised,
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

    const { set, fields } = parseCategory(body);
    if (Object.keys(fields).length) return fail(firstProblem(fields), 400, { fields });

    await connectDB();
    const taken = { name: "A product type with this name already exists" };
    if (await Category.exists({ slug: String(set.slug) })) return fail(taken.name, 409, { fields: { name: taken.name } });

    // No link given: build it from the name, e.g. /collections/pure-cow-ghee
    if (set.href === undefined) set.href = `/collections/${set.slug}`;

    try {
      const category = await Category.create(set);
      return ok({ message: "Product type created", category: serializeCategory(category, 0) }, 201);
    } catch (err) {
      // Two requests with the same name at the same moment: the database index rejects the second
      if (isDuplicateKeyError(err)) return fail(taken.name, 409, { fields: { name: taken.name } });
      throw err;
    }
  } catch (err) {
    return serverError(err);
  }
}