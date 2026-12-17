/**
 * FILE PATH: app/api/users/wishlist/route.ts
 * Auth:      header "Authorization: Bearer <customer token>" (required)
 *
 * GET  /api/users/wishlist   -> my saved products (newest saved first) + productIds for the heart buttons
 * POST /api/users/wishlist   body: { "productId": "<product id>" }  -> save a product
 *   Saving the same product again is fine (200, nothing changes). A hidden or unknown product answers 404.
 */
import { connection } from "next/server";
import { connectDB } from "@/lib/db";
import { MAX_WISHLIST } from "@/lib/constants";
import { fail, ok, readJson, serverError } from "@/lib/http";
import { categoryInfoFor, serializePublicProduct } from "@/lib/publicProducts";
import { getCurrentUser } from "@/lib/session";
import { isObjectId } from "@/lib/validate";
import Product from "@/models/Product";
import Wishlist from "@/models/Wishlist";

const notLoggedIn = () => fail("No user is logged in. Please log in.", 401, { loggedIn: false });
const full = () => fail(`Your wishlist is full (${MAX_WISHLIST} products). Remove one first.`, 409);

export async function GET() {
  await connection(); // always run per request, never at build time (Next.js 16 Cache Components)
  try {
    const user = await getCurrentUser();
    if (!user) return notLoggedIn();

    await connectDB();
    const saved = await Wishlist.find({ user: user._id }).sort({ _id: -1 }).lean(); // only MY wishlist
    const found = await Product.find({ _id: { $in: saved.map((s) => s.product) }, active: true }).lean();
    const byId = new Map(found.map((p) => [String(p._id), p]));
    // Products that were hidden or deleted since they were saved are left out
    const products = saved.map((s) => byId.get(String(s.product))).filter((p): p is NonNullable<typeof p> => !!p);

    const categories = await categoryInfoFor(products);
    return ok({
      products: products.map((p) => serializePublicProduct(p, categories)),
      productIds: products.map((p) => String(p._id)),
      total: products.length,
      max: MAX_WISHLIST,
    });
  } catch (err) {
    return serverError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return notLoggedIn();

    const body = await readJson(request);
    if (!body) return fail("Invalid request");
    if (!isObjectId(body.productId)) return fail("Choose a product", 400, { fields: { productId: "Choose a product" } });

    await connectDB();
    const product = await Product.findOne({ _id: body.productId, active: true }).select("_id").lean();
    if (!product) return fail("Product not found", 404);

    if (await Wishlist.exists({ user: user._id, product: product._id })) return ok({ message: "Already in your wishlist", added: false });

    let count = await Wishlist.countDocuments({ user: user._id });
    if (count >= MAX_WISHLIST) {
      // Make room first: products that are hidden or deleted no longer count
      const all = await Wishlist.find({ user: user._id }).select("product").lean();
      const alive = new Set((await Product.find({ _id: { $in: all.map((a) => a.product) }, active: true }).select("_id").lean()).map((p) => String(p._id)));
      const dead = all.filter((a) => !alive.has(String(a.product))).map((a) => a._id);
      if (dead.length) await Wishlist.deleteMany({ _id: { $in: dead }, user: user._id });
      count = await Wishlist.countDocuments({ user: user._id });
      if (count >= MAX_WISHLIST) return full();
    }

    // Saved only if it is not there yet (two taps at the same moment: one adds, the other sees "already")
    const res = await Wishlist.updateOne({ user: user._id, product: product._id }, { $setOnInsert: { user: user._id, product: product._id } }, { upsert: true });
    if (!res.upsertedId) return ok({ message: "Already in your wishlist", added: false });

    // Keep the limit exact when many saves arrive together: the ones that came first stay
    if ((await Wishlist.countDocuments({ user: user._id, _id: { $lte: res.upsertedId } })) > MAX_WISHLIST) {
      await Wishlist.deleteOne({ _id: res.upsertedId });
      return full();
    }
    return ok({ message: "Added to your wishlist", added: true }, 201);
  } catch (err) {
    return serverError(err);
  }
}