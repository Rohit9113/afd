/**
 * FILE PATH: app/api/admin/newsletter/[id]/route.ts
 * Auth:      header "Authorization: Bearer <admin token>" (required)
 *
 * DELETE /api/admin/newsletter/:id   -> remove one subscriber from the list
 */
import { connectDB } from "@/lib/db";
import { fail, ok, serverError } from "@/lib/http";
import { getCurrentAdmin } from "@/lib/session";
import { isObjectId } from "@/lib/validate";
import Subscriber from "@/models/Subscriber";

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, { params }: Ctx) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return fail("No admin is logged in. Please log in.", 401, { loggedIn: false });

    const { id } = await params;
    if (!isObjectId(id)) return fail("Subscriber not found", 404);

    await connectDB();
    const gone = await Subscriber.findByIdAndDelete(id).select("email");
    if (!gone) return fail("Subscriber not found", 404);
    return ok({ message: "Subscriber removed", id, email: gone.email });
  } catch (err) {
    return serverError(err);
  }
}