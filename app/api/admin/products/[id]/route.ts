/**
 * FILE PATH: app/api/admin/products/[id]/route.ts
 * Auth:      header "Authorization: Bearer <admin token>" (required)
 *
 * GET    /api/admin/products/:id  -> one product
 * PUT    /api/admin/products/:id  -> edit the product (name, size, price, stock, emoji are required)
 * PATCH  /api/admin/products/:id  -> quick change of price, oldPrice and/or stock only
 * DELETE /api/admin/products/:id  -> delete the product
 */
import { connection } from "next/server";
import { connectDB } from "@/lib/db";
import { fail, ok, readJson, serverError } from "@/lib/http";
import {
  categoryNames,
  firstProblem,
  parseProduct,
  priceProblem,
  serializeProduct,
  stockProblem,
  type FieldErrors,
} from "@/lib/products";
import { getCurrentAdmin } from "@/lib/session";
import { isObjectId } from "@/lib/validate";
import Product from "@/models/Product";

type Ctx = { params: Promise<{ id: string }> };

const notLoggedIn = () => fail("No admin is logged in. Please log in.", 401, { loggedIn: false });
const notFound = () => fail("Product not found", 404);

export async function GET(_request: Request, { params }: Ctx) {
  await connection();
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return notLoggedIn();

    const { id } = await params;
    if (!isObjectId(id)) return notFound();

    await connectDB();
    const product = await Product.findById(id).lean();
    if (!product) return notFound();

    return ok({ product: serializeProduct(product, await categoryNames([product])) });
  } catch (err) {
    return serverError(err);
  }
}

export async function PUT(request: Request, { params }: Ctx) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return notLoggedIn();

    const { id } = await params;
    if (!isObjectId(id)) return notFound();

    const body = await readJson(request);
    if (!body) return fail("Invalid request");

    const { set, unset, fields } = await parseProduct(body);
    if (Object.keys(fields).length) return fail(firstProblem(fields), 400, { fields });

    await connectDB();
    const product = await Product.findById(id);
    if (!product) return notFound();

    product.set(set);
    for (const key of unset) product.set(key, undefined);
    await product.save();

    return ok({ message: "Product updated", product: serializeProduct(product, await categoryNames([product])) });
  } catch (err) {
    return serverError(err);
  }
}

const QUICK_FIELDS = ["price", "oldPrice", "stock"];

export async function PATCH(request: Request, { params }: Ctx) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return notLoggedIn();

    const { id } = await params;
    if (!isObjectId(id)) return notFound();

    const body = await readJson(request);
    if (!body) return fail("Invalid request");

    const keys = Object.keys(body);
    if (keys.length === 0) return fail("Send price, oldPrice or stock");
    const unknown = keys.filter((k) => !QUICK_FIELDS.includes(k));
    if (unknown.length) return fail(`This request can only change price, oldPrice and stock (not: ${unknown.join(", ")})`);

    await connectDB();
    const product = await Product.findById(id);
    if (!product) return notFound();

    const fields: FieldErrors = {};
    let price = product.price;
    let oldPrice: number | null | undefined = product.oldPrice;

    if (body.price !== undefined) {
      const e = priceProblem(body.price, "price");
      if (e) fields.price = e;
      else price = body.price as number;
    }
    if (body.oldPrice !== undefined) {
      if (body.oldPrice === null || body.oldPrice === "") oldPrice = null;
      else {
        const e = priceProblem(body.oldPrice, "old price");
        if (e) fields.oldPrice = e;
        else oldPrice = body.oldPrice as number;
      }
    }
    if (body.stock !== undefined) {
      const e = stockProblem(body.stock);
      if (e) fields.stock = e;
    }
    // The struck-through price must always be higher than the real price
    if (!fields.price && !fields.oldPrice && oldPrice != null && oldPrice <= price) {
      fields[body.oldPrice !== undefined ? "oldPrice" : "price"] = "Old price must be higher than the price";
    }
    if (Object.keys(fields).length) return fail(firstProblem(fields), 400, { fields });

    if (body.price !== undefined) product.price = price;
    if (body.oldPrice !== undefined) product.set("oldPrice", oldPrice ?? undefined);
    if (body.stock !== undefined) product.stock = body.stock as number;
    await product.save();

    return ok({ message: "Product updated", product: serializeProduct(product, await categoryNames([product])) });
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
    const deleted = await Product.findByIdAndDelete(id).select("name");
    if (!deleted) return notFound();

    return ok({ message: "Product deleted", id, name: deleted.name });
  } catch (err) {
    return serverError(err);
  }
}