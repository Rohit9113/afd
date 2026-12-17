/**
 * FILE PATH: app/api/products/[id]/route.ts
 * Public: NO login needed.
 *
 * GET /api/products/:id   -> one product for its page, plus up to 4 related products.
 *   A hidden (inactive) product answers 404, exactly like a product that does not exist.
 */
import { connection } from "next/server";
import { connectDB } from "@/lib/db";
import { fail, ok, serverError } from "@/lib/http";
import { categoryInfoFor, serializePublicProduct } from "@/lib/publicProducts";
import { isObjectId } from "@/lib/validate";
import Product from "@/models/Product";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Ctx) {
  await connection();
  try {
    const { id } = await params;
    if (!isObjectId(id)) return fail("Product not found", 404);

    await connectDB();
    const product = await Product.findOne({ _id: id, active: true }).lean();
    if (!product) return fail("Product not found", 404);

    // "You may also like": same product type first, then the best rated of the rest
    const sameType = product.category
      ? await Product.find({ active: true, category: product.category, _id: { $ne: product._id } }).sort({ rating: -1, _id: -1 }).limit(4).lean()
      : [];
    const more =
      sameType.length < 4
        ? await Product.find({ active: true, _id: { $nin: [product._id, ...sameType.map((p) => p._id)] } })
            .sort({ rating: -1, _id: -1 })
            .limit(4 - sameType.length)
            .lean()
        : [];
    const related = [...sameType, ...more];

    const categories = await categoryInfoFor([product, ...related]);
    return ok({
      product: serializePublicProduct(product, categories),
      related: related.map((p) => serializePublicProduct(p, categories)),
    });
  } catch (err) {
    return serverError(err);
  }
}