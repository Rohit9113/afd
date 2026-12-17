/**
 * FILE PATH: app/api/categories/route.ts
 * Public: NO login needed.
 *
 * GET /api/categories   -> all product types (for the "Shop by type" section and the menu),
 *                          with how many products visitors can buy in each
 */
import { connection } from "next/server";
import { connectDB } from "@/lib/db";
import { ok, serverError } from "@/lib/http";
import Category from "@/models/Category";
import Product from "@/models/Product";

export async function GET() {
  await connection();
  try {
    await connectDB();
    const [categories, counts] = await Promise.all([
      Category.find().sort({ createdAt: 1, _id: 1 }).lean(), // the order the admin added them
      Product.aggregate<{ _id: unknown; n: number }>([
        { $match: { active: true, category: { $ne: null } } }, // hidden products are not counted
        { $group: { _id: "$category", n: { $sum: 1 } } },
      ]),
    ]);
    const countOf = new Map(counts.map((c) => [String(c._id), c.n]));

    return ok({
      categories: categories.map((c) => ({
        id: String(c._id),
        name: c.name,
        slug: c.slug,
        href: c.href,
        emoji: c.emoji,
        image: c.image ?? "",
        productCount: countOf.get(String(c._id)) ?? 0,
      })),
    });
  } catch (err) {
    return serverError(err);
  }
}