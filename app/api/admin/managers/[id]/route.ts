/**
 * FILE PATH: app/api/admin/managers/[id]/route.ts
 * Auth:      header "Authorization: Bearer <SuperAdmin token>" (a Manager gets 403)
 *
 * DELETE /api/admin/managers/:id   -> remove a Manager. Their login stops working at once.
 *   Only a Manager can be removed here; the SuperAdmin account can never be deleted by this API.
 */
import { connectDB } from "@/lib/db";
import { getAdminWithRole } from "@/lib/adminAuth";
import { fail, ok, serverError } from "@/lib/http";
import { isObjectId } from "@/lib/validate";
import Admin from "@/models/Admin";

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, { params }: Ctx) {
  try {
    const who = await getAdminWithRole();
    if (!who) return fail("No admin is logged in. Please log in.", 401, { loggedIn: false });
    if (!who.isSuperAdmin) return fail("Only the SuperAdmin can manage managers", 403);

    const { id } = await params;
    if (!isObjectId(id)) return fail("Manager not found", 404);

    await connectDB();
    const gone = await Admin.findOneAndDelete({ _id: id, role: "Manager" }).select("name email");
    if (!gone) return fail("Manager not found", 404);
    return ok({ message: "Manager removed", id, name: gone.name, email: gone.email });
  } catch (err) {
    return serverError(err);
  }
}