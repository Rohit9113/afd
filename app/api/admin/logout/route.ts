/**
 * FILE PATH: app/api/admin/logout/route.ts
 * URL:       POST /api/admin/logout
 * Auth:      header "Authorization: Bearer <token>" (required)
 *
 * Logs the admin out. The token stops working immediately, also if someone copied it.
 */
import { fail, ok, serverError } from "@/lib/http";
import { getCurrentAdmin } from "@/lib/session";
import Admin from "@/models/Admin";

export async function POST() {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return fail("No admin is logged in. Send the admin token to log out.", 401, { loggedIn: false });
    }

    await Admin.updateOne({ _id: admin._id }, { $inc: { tokenVersion: 1 } }); // old tokens stop working
    console.log(`[logout] admin ${admin.email} (${admin.role})`); // shows in the terminal

    return ok({
      loggedIn: false,
      message: "Admin logged out successfully",
      admin: { id: String(admin._id), name: admin.name, email: admin.email, role: admin.role },
    });
  } catch (err) {
    return serverError(err);
  }
}