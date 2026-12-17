/**
 * FILE PATH: app/api/users/orders/[id]/route.ts
 * Auth:      header "Authorization: Bearer <customer token>" (required)
 *
 * GET /api/users/orders/:id   -> one of MY orders. Another customer's order answers 404.
 */
import { connection } from "next/server";
import { connectDB } from "@/lib/db";
import { fail, ok, serverError } from "@/lib/http";
import { getCurrentUser } from "@/lib/session";
import { serializeUserOrder } from "@/lib/userOrders";
import { isObjectId } from "@/lib/validate";
import Order from "@/models/Order";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Ctx) {
  await connection();
  try {
    const user = await getCurrentUser();
    if (!user) return fail("No user is logged in. Please log in.", 401, { loggedIn: false });

    const { id } = await params;
    if (!isObjectId(id)) return fail("Order not found", 404);

    await connectDB();
    const order = await Order.findOne({ _id: id, user: user._id }).lean(); // the owner is part of the search
    if (!order) return fail("Order not found", 404);
    return ok({ order: serializeUserOrder(order) });
  } catch (err) {
    return serverError(err);
  }
}