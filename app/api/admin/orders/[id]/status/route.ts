/**
 * FILE PATH: app/api/admin/orders/[id]/status/route.ts
 * Auth:      header "Authorization: Bearer <admin token>" (required)
 *
 * PATCH /api/admin/orders/:id/status   body: { "status": "packed" }
 *   Moves an order forward: placed -> packed -> shipped -> out_for_delivery -> delivered.
 *   It can never go backwards. To cancel, use POST /api/admin/orders/:id/cancel.
 *   Marking "delivered" also marks a Cash on Delivery order as paid.
 */
import { connectDB } from "@/lib/db";
import { fail, ok, readJson, serverError, str } from "@/lib/http";
import { serializeOrder } from "@/lib/orders";
import { FLOW, type OrderStatus } from "@/lib/orderStatus";
import { getCurrentAdmin } from "@/lib/session";
import { isObjectId } from "@/lib/validate";
import Order from "@/models/Order";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Ctx) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return fail("No admin is logged in. Please log in.", 401, { loggedIn: false });

    const { id } = await params;
    if (!isObjectId(id)) return fail("Order not found", 404);

    const body = await readJson(request);
    if (!body) return fail("Invalid request");
    const keys = Object.keys(body);
    if (keys.length !== 1 || keys[0] !== "status") return fail("Send only { \"status\": \"...\" }");

    const next = str(body.status) as OrderStatus;
    if (next === "cancelled") return fail("To cancel an order use the cancel API", 400, { fields: { status: "Use the cancel API" } });
    const nextStage = FLOW.indexOf(next as (typeof FLOW)[number]);
    if (nextStage === -1) return fail(`status must be one of: ${FLOW.join(", ")}`, 400, { fields: { status: "Invalid status" } });

    await connectDB();
    const order = await Order.findById(id).select("status payment.method");
    if (!order) return fail("Order not found", 404);
    if (order.status === "cancelled") return fail("This order is cancelled and cannot be changed", 409);
    const currentStage = FLOW.indexOf(order.status as (typeof FLOW)[number]);
    if (nextStage === currentStage) return fail(`The order is already "${next}"`, 409);
    if (nextStage < currentStage) return fail("An order cannot go back to an earlier status", 409);

    const now = new Date();
    const set: Record<string, unknown> = { status: next };
    if (next === "delivered") {
      set.deliveredAt = now;
      if (order.payment?.method === "cod") set["payment.paid"] = true; // cash collected at the door
    }

    // Only applies if the status is still what we just read (two admins at once, or a cancel in between)
    const updated = await Order.findOneAndUpdate(
      { _id: id, status: order.status },
      { $set: set, $push: { statusHistory: { status: next, at: now } } },
      { new: true }
    ).lean();
    if (!updated) return fail("The order was changed by someone else. Reload and try again.", 409);

    return ok({ message: `Order marked as ${next}`, order: serializeOrder(updated) });
  } catch (err) {
    return serverError(err);
  }
}