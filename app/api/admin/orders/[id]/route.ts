/**
 * FILE PATH: app/api/admin/orders/[id]/route.ts
 * Auth:      header "Authorization: Bearer <admin token>" (required)
 *
 * GET    /api/admin/orders/:id  -> one order with all details
 * DELETE /api/admin/orders/:id  -> delete an order (only a delivered or cancelled one)
 */
import { connection } from "next/server";
import { connectDB } from "@/lib/db";
import { fail, ok, serverError } from "@/lib/http";
import { serializeOrder } from "@/lib/orders";
import { DELETABLE } from "@/lib/orderStatus";
import { getCurrentAdmin } from "@/lib/session";
import { isObjectId } from "@/lib/validate";
import Order from "@/models/Order";

type Ctx = { params: Promise<{ id: string }> };

const notLoggedIn = () => fail("No admin is logged in. Please log in.", 401, { loggedIn: false });
const notFound = () => fail("Order not found", 404);

export async function GET(_request: Request, { params }: Ctx) {
  await connection();
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return notLoggedIn();

    const { id } = await params;
    if (!isObjectId(id)) return notFound();

    await connectDB();
    const order = await Order.findById(id).lean();
    if (!order) return notFound();
    return ok({ order: serializeOrder(order) });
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
    // One step: delete only if the order is finished. A live order can never be deleted by mistake.
    const gone = await Order.findOneAndDelete({ _id: id, status: { $in: DELETABLE } }).select("orderNumber");
    if (gone) return ok({ message: "Order deleted", id, orderNumber: gone.orderNumber });

    const exists = await Order.exists({ _id: id });
    if (!exists) return notFound();
    return fail("Only a delivered or cancelled order can be deleted", 409);
  } catch (err) {
    return serverError(err);
  }
}