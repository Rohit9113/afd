/**
 * FILE PATH: app/api/users/orders/[id]/cancel/route.ts
 * Auth:      header "Authorization: Bearer <customer token>" (required)
 *
 * POST /api/users/orders/:id/cancel   body (optional): { "reason": "Ordered by mistake" }
 *   A customer can cancel MY order only while it is "placed" or "packed" (before shipping).
 *   The items go back into stock.
 */
import { connectDB } from "@/lib/db";
import { fail, ok, readJson, serverError } from "@/lib/http";
import { CANCELLABLE } from "@/lib/orderStatus";
import { getCurrentUser } from "@/lib/session";
import { serializeUserOrder } from "@/lib/userOrders";
import { isObjectId } from "@/lib/validate";
import Order from "@/models/Order";
import Product from "@/models/Product";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Ctx) {
  try {
    const user = await getCurrentUser();
    if (!user) return fail("No user is logged in. Please log in.", 401, { loggedIn: false });

    const { id } = await params;
    if (!isObjectId(id)) return fail("Order not found", 404);

    // The body is optional; if there is one it must be a JSON object
    let reason = "Cancelled by customer";
    if ((request.headers.get("content-length") ?? "0") !== "0") {
      const body = await readJson(request);
      if (!body) return fail("Invalid request");
      if (body.reason !== undefined && body.reason !== null) {
        if (typeof body.reason !== "string" || body.reason.trim().length > 200) {
          return fail("Reason must be text up to 200 characters", 400, { fields: { reason: "Up to 200 characters" } });
        }
        if (body.reason.trim()) reason = body.reason.trim();
      }
    }

    await connectDB();
    const now = new Date();
    // One step: only MY order, and only while it is before shipping. Two cancels at once -> one wins, stock returns once.
    const cancelled = await Order.findOneAndUpdate(
      { _id: id, user: user._id, status: { $in: CANCELLABLE } },
      { $set: { status: "cancelled", cancelledAt: now, cancelReason: reason }, $push: { statusHistory: { status: "cancelled", at: now } } },
      { new: true }
    ).lean();

    if (!cancelled) {
      const current = await Order.findOne({ _id: id, user: user._id }).select("status").lean();
      if (!current) return fail("Order not found", 404);
      if (current.status === "cancelled") return fail("This order is already cancelled", 409);
      return fail("This order can no longer be cancelled because it has been shipped", 409);
    }

    const restock = cancelled.items
      .filter((i) => i.product)
      .map((i) => ({ updateOne: { filter: { _id: i.product }, update: { $inc: { stock: i.qty } } } }));
    if (restock.length) await Product.bulkWrite(restock);

    return ok({ message: "Order cancelled", refundNeeded: !!cancelled.payment?.paid, order: serializeUserOrder(cancelled) });
  } catch (err) {
    return serverError(err);
  }
}