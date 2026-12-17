/**
 * FILE PATH: app/api/admin/customers/[id]/route.ts
 * Auth:      header "Authorization: Bearer <admin token>" (required)
 *
 * GET /api/admin/customers/:id   -> one customer with their order totals and their latest 20 orders
 */
import { connection } from "next/server";
import { connectDB } from "@/lib/db";
import { serializeCustomer, statsFor, statsOrEmpty } from "@/lib/customers";
import { fail, ok, serverError } from "@/lib/http";
import { serializeOrder } from "@/lib/orders";
import { getCurrentAdmin } from "@/lib/session";
import { isObjectId } from "@/lib/validate";
import Order from "@/models/Order";
import User from "@/models/User";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Ctx) {
  await connection();
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return fail("No admin is logged in. Please log in.", 401, { loggedIn: false });

    const { id } = await params;
    if (!isObjectId(id)) return fail("Customer not found", 404);

    await connectDB();
    const user = await User.findById(id).lean();
    if (!user) return fail("Customer not found", 404);

    const [stats, orders] = await Promise.all([
      statsFor([user._id]),
      Order.find({ user: user._id }).sort({ createdAt: -1, _id: -1 }).limit(20).lean(),
    ]);

    return ok({
      customer: serializeCustomer(user, statsOrEmpty(stats, user._id)),
      orders: orders.map(serializeOrder),
    });
  } catch (err) {
    return serverError(err);
  }
}