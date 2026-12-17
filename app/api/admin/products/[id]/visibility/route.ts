/**
 * FILE PATH: app/api/admin/products/[id]/visibility/route.ts
 * URL:       PATCH /api/admin/products/:id/visibility
 * Auth:      header "Authorization: Bearer <admin token>" (required)
 * Body:      { "active": true }   (true = shown on the website, false = hidden)
 */
import { connectDB } from "@/lib/db";
import { fail, ok, readJson, serverError } from "@/lib/http";
import { categoryNames, serializeProduct } from "@/lib/products";
import { getCurrentAdmin } from "@/lib/session";
import { isObjectId } from "@/lib/validate";
import Product from "@/models/Product";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return fail("No admin is logged in. Please log in.", 401, { loggedIn: false });

    const { id } = await params;
    if (!isObjectId(id)) return fail("Product not found", 404);

    const body = await readJson(request);
    if (!body) return fail("Invalid request");
    if (typeof body.active !== "boolean" || Object.keys(body).length !== 1) {
      return fail('Send only { "active": true } or { "active": false }', 400, { fields: { active: "Active must be true or false" } });
    }

    await connectDB();
    const product = await Product.findByIdAndUpdate(id, { $set: { active: body.active } }, { new: true }).lean();
    if (!product) return fail("Product not found", 404);

    return ok({
      message: body.active ? "Product is now shown on the website" : "Product is now hidden on the website",
      product: serializeProduct(product, await categoryNames([product])),
    });
  } catch (err) {
    return serverError(err);
  }
}