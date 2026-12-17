/**
 * FILE PATH: app/api/admin/password/route.ts
 * URL:       PATCH /api/admin/password
 * Auth:      header "Authorization: Bearer <admin token>" (required)
 * Body:      { "currentPassword": "...", "newPassword": "..." }
 *
 * Changes the logged-in admin's password.
 * - The current password must be right (so a stolen token alone cannot change it).
 * - Every older token of this admin stops working, and a fresh token is returned,
 *   so this admin stays logged in. The frontend must save the new token.
 */
import { fail, ok, readJson, serverError, str, tooManyRequests } from "@/lib/http";
import { hashPassword, verifyPassword } from "@/lib/password";
import { createLimiter } from "@/lib/rateLimit";
import { createSession, getCurrentAdmin } from "@/lib/session";
import { passwordProblem } from "@/lib/validate";
import Admin from "@/models/Admin";

// 5 wrong "current password" tries per admin every 15 minutes
const wrongCurrent = createLimiter("admin-change-password", 5, 15 * 60 * 1000);

export async function PATCH(request: Request) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return fail("No admin is logged in. Please log in.", 401, { loggedIn: false });

    const limit = wrongCurrent.check(String(admin._id));
    if (limit.blocked) return tooManyRequests(limit.retryAfterSeconds);

    const body = await readJson(request);
    if (!body) return fail("Invalid request");

    const currentPassword = str(body.currentPassword);
    const newPassword = str(body.newPassword);

    if (!currentPassword || !newPassword) return fail("Enter your current password and the new password");

    const problem = passwordProblem(newPassword);
    if (problem) return fail(problem, 400, { fields: { newPassword: problem } });
    if (newPassword === currentPassword) {
      return fail("The new password must be different from the current password", 400, {
        fields: { newPassword: "The new password must be different from the current password" },
      });
    }

    // passwordHash is hidden by default, so ask for it
    const withHash = await Admin.findById(admin._id).select("+passwordHash");
    if (!withHash) return fail("No admin is logged in. Please log in.", 401, { loggedIn: false });

    if (!(await verifyPassword(currentPassword, withHash.passwordHash))) {
      wrongCurrent.hit(String(admin._id));
      return fail("Current password is incorrect", 400, { fields: { currentPassword: "Current password is incorrect" } });
    }

    // One atomic step. It only succeeds while this token is still the valid one,
    // so two requests at the same moment cannot both win.
    const updated = await Admin.findOneAndUpdate(
      { _id: admin._id, tokenVersion: admin.tokenVersion ?? 0 },
      { $set: { passwordHash: await hashPassword(newPassword) }, $inc: { tokenVersion: 1 } },
      { new: true }
    );
    if (!updated) return fail("No admin is logged in. Please log in.", 401, { loggedIn: false });

    wrongCurrent.reset(String(admin._id));
    const token = await createSession("admin", String(updated._id), true, updated.tokenVersion);
    console.log(`[password] admin ${updated.email} changed the password`);

    return ok({
      message: "Password changed successfully",
      token, // the old token no longer works, save this one
      role: updated.role,
    });
  } catch (err) {
    return serverError(err);
  }
}