/**
 * FILE PATH: app/api/admin/customers/[id]/block/route.ts
 * Auth:      header "Authorization: Bearer <admin token>" (required)
 *
 * PATCH /api/admin/customers/:id/block   body: { "blocked": true }  (or false to unblock)
 *   A blocked customer is logged out at once and cannot log in. Unblocking lets them log in again
 *   (they have to log in fresh: their old login does not come back).
 */
import { connectDB } from "@/lib/db";
import { serializeCustomer, statsFor, statsOrEmpty } from "@/lib/customers";
import { fail, ok, readJson, serverError } from "@/lib/http";
import { getCurrentAdmin } from "@/lib/session";
import { isObjectId } from "@/lib/validate";
import User from "@/models/User";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Ctx) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return fail("No admin is logged in. Please log in.", 401, { loggedIn: false });

    const { id } = await params;
    if (!isObjectId(id)) return fail("Customer not found", 404);

    const body = await readJson(request);
    if (!body) return fail("Invalid request");
    const keys = Object.keys(body);
    if (keys.length !== 1 || keys[0] !== "blocked" || typeof body.blocked !== "boolean") {
      return fail("Send only { \"blocked\": true } or { \"blocked\": false }", 400, { fields: { blocked: "Must be true or false" } });
    }
    const blocked = body.blocked;

    await connectDB();
    // Blocking also raises tokenVersion, so a login made before the block can never work again
    const user = await User.findByIdAndUpdate(
      id,
      blocked ? { $set: { blocked: true }, $inc: { tokenVersion: 1 } } : { $set: { blocked: false } },
      { new: true }
    ).lean();
    if (!user) return fail("Customer not found", 404);

    const stats = await statsFor([user._id]);
    return ok({
      message: blocked ? "Customer blocked" : "Customer unblocked",
      customer: serializeCustomer(user, statsOrEmpty(stats, user._id)),
    });
  } catch (err) {
    return serverError(err);
  }
}