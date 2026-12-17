/**
 * FILE PATH: app/api/admin/orders/[id]/cancel/route.ts
 * Auth:      header "Authorization: Bearer <admin token>" (required)
 *
 * POST /api/admin/orders/:id/cancel   body (optional): { "reason": "Customer asked to cancel" }
 *   Only an order that is "placed" or "packed" can be cancelled. The items go back into stock.
 *   If the customer had already paid online, the reply says refundNeeded: true.
 */
import { connectDB } from "@/lib/db";
import { fail, ok, readJson, serverError } from "@/lib/http";
import { serializeOrder } from "@/lib/orders";
import { CANCELLABLE } from "@/lib/orderStatus";
import { getCurrentAdmin } from "@/lib/session";
import { isObjectId } from "@/lib/validate";
import Order from "@/models/Order";
import Product from "@/models/Product";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Ctx) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return fail("No admin is logged in. Please log in.", 401, { loggedIn: false });

    const { id } = await params;
    if (!isObjectId(id)) return fail("Order not found", 404);

    // The body is optional; if there is one it must be a JSON object
    let reason = "";
    if ((request.headers.get("content-length") ?? "0") !== "0") {
      const body = await readJson(request);
      if (!body) return fail("Invalid request");
      if (body.reason !== undefined && body.reason !== null) {
        if (typeof body.reason !== "string" || body.reason.trim().length > 200) {
          return fail("Reason must be text up to 200 characters", 400, { fields: { reason: "Up to 200 characters" } });
        }
        reason = body.reason.trim();
      }
    }

    await connectDB();
    const now = new Date();
    // One step: cancel only if it is still before shipping. Two cancels at once -> only one wins, stock is returned once.
    const cancelled = await Order.findOneAndUpdate(
      { _id: id, status: { $in: CANCELLABLE } },
      {
        $set: { status: "cancelled", cancelledAt: now, ...(reason ? { cancelReason: reason } : {}) },
        $push: { statusHistory: { status: "cancelled", at: now } },
      },
      { new: true }
    ).lean();

    if (!cancelled) {
      const current = await Order.findById(id).select("status").lean();
      if (!current) return fail("Order not found", 404);
      if (current.status === "cancelled") return fail("This order is already cancelled", 409);
      return fail("An order can only be cancelled before it is shipped", 409);
    }

    // Put the items back into stock (a deleted product is skipped)
    const restock = cancelled.items
      .filter((i) => i.product)
      .map((i) => ({ updateOne: { filter: { _id: i.product }, update: { $inc: { stock: i.qty } } } }));
    if (restock.length) await Product.bulkWrite(restock);

    const paidOnline = !!cancelled.payment?.paid;
    return ok({
      message: "Order cancelled",
      refundNeeded: paidOnline, // true = the customer already paid, so the money has to be refunded
      order: serializeOrder(cancelled),
    });
  } catch (err) {
    return serverError(err);
  }
}