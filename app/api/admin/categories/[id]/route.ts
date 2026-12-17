/**
 * FILE PATH: app/api/admin/categories/[id]/route.ts
 * Auth:      header "Authorization: Bearer <admin token>" (required)
 *
 * PUT    /api/admin/categories/:id  -> edit a product type (name and emoji are required)
 * DELETE /api/admin/categories/:id  -> delete it; its products become "Uncategorised"
 */
import { connectDB } from "@/lib/db";
import { firstProblem } from "@/lib/products";
import { parseCategory, serializeCategory } from "@/lib/categories";
import { fail, isDuplicateKeyError, ok, readJson, serverError } from "@/lib/http";
import { getCurrentAdmin } from "@/lib/session";
import { isObjectId } from "@/lib/validate";
import Category from "@/models/Category";
import Product from "@/models/Product";

type Ctx = { params: Promise<{ id: string }> };

const notLoggedIn = () => fail("No admin is logged in. Please log in.", 401, { loggedIn: false });
const notFound = () => fail("Product type not found", 404);
const taken = "A product type with this name already exists";

export async function PUT(request: Request, { params }: Ctx) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return notLoggedIn();

    const { id } = await params;
    if (!isObjectId(id)) return notFound();

    const body = await readJson(request);
    if (!body) return fail("Invalid request");

    const { set, unset, autoHref, fields } = parseCategory(body);
    if (Object.keys(fields).length) return fail(firstProblem(fields), 400, { fields });

    await connectDB();
    const category = await Category.findById(id);
    if (!category) return notFound();

    if (await Category.exists({ slug: String(set.slug), _id: { $ne: category._id } })) {
      return fail(taken, 409, { fields: { name: taken } });
    }

    // The link follows the name when it was made from the name (or was cleared); a custom link is kept.
    const wasAuto = category.href === `/collections/${category.slug}`;
    if (set.href === undefined && (autoHref || wasAuto)) set.href = `/collections/${set.slug}`;

    category.set(set);
    for (const key of unset) category.set(key, undefined);
    try {
      await category.save();
    } catch (err) {
      if (isDuplicateKeyError(err)) return fail(taken, 409, { fields: { name: taken } });
      throw err;
    }

    const productCount = await Product.countDocuments({ category: category._id });
    return ok({ message: "Product type updated", category: serializeCategory(category, productCount) });
  } catch (err) {
    return serverError(err);
  }
}

export async function DELETE(_request: Request, { params }: Ctx) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return notLoggedIn();

    const { id } = await params;
    if (!isObjectId(id)) return notFound();

    await connectDB();
    const category = await Category.findById(id).select("name");
    if (!category) return notFound();

    // Products first, so no product is ever left pointing at a type that no longer exists.
    const unlink = () => Product.updateMany({ category: category._id }, { $set: { category: null } });
    const first = await unlink();
    await Category.deleteOne({ _id: category._id });
    const late = await unlink(); // a product saved with this type in the middle of the delete

    return ok({
      message: "Product type deleted",
      id,
      name: category.name,
      unlinkedProducts: first.modifiedCount + late.modifiedCount, // these products are now "Uncategorised"
    });
  } catch (err) {
    return serverError(err);
  }
}