/**
 * FILE PATH: app/api/admin/images/[id]/route.ts
 * Auth:      header "Authorization: Bearer <admin token>" (required)
 *
 * DELETE /api/admin/images/:id  -> delete an uploaded photo (refused while a product or product type uses it)
 */
import { connectDB } from "@/lib/db";
import { fail, ok, serverError } from "@/lib/http";
import { imageUrl } from "@/lib/images";
import { getCurrentAdmin } from "@/lib/session";
import { isObjectId } from "@/lib/validate";
import Category from "@/models/Category";
import Image from "@/models/Image";
import Product from "@/models/Product";

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, { params }: Ctx) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return fail("No admin is logged in. Please log in.", 401, { loggedIn: false });

    const { id } = await params;
    if (!isObjectId(id)) return fail("Photo not found", 404);

    await connectDB();
    if (!(await Image.exists({ _id: id }))) return fail("Photo not found", 404);

    // Never leave a broken picture on the website
    const url = imageUrl(id);
    const [products, categories] = await Promise.all([
      Product.countDocuments({ image: url }),
      Category.countDocuments({ image: url }),
    ]);
    if (products || categories) {
      return fail("This photo is still in use. Remove it from the product or product type first.", 409, {
        usedBy: { products, categories },
      });
    }

    await Image.deleteOne({ _id: id });
    return ok({ message: "Photo deleted", id });
  } catch (err) {
    return serverError(err);
  }
}