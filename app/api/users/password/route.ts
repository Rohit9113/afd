/**
 * FILE PATH: app/api/users/password/route.ts
 * Auth:      header "Authorization: Bearer <customer token>" (required)
 *
 * PATCH /api/users/password   body: { "currentPassword": "...", "newPassword": "...", "remember"?: true }
 *   - The current password must be right (a stolen token alone cannot change it).
 *   - Every older token stops working and a fresh token is returned. The frontend must save it.
 */
import { connectDB } from "@/lib/db";
import { fail, ok, readJson, serverError, str, tooManyRequests } from "@/lib/http";
import { hashPassword, verifyPassword } from "@/lib/password";
import { createLimiter } from "@/lib/rateLimit";
import { createSession, getCurrentUser } from "@/lib/session";
import { passwordProblem } from "@/lib/validate";
import User from "@/models/User";

// 5 wrong "current password" tries per customer every 15 minutes
const wrongCurrent = createLimiter("user-change-password", 5, 15 * 60 * 1000);

export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return fail("No user is logged in. Please log in.", 401, { loggedIn: false });

    const limit = wrongCurrent.check(String(user._id));
    if (limit.blocked) return tooManyRequests(limit.retryAfterSeconds);

    const body = await readJson(request);
    if (!body) return fail("Invalid request");

    const currentPassword = str(body.currentPassword);
    const newPassword = str(body.newPassword);
    if (!currentPassword || !newPassword) return fail("Enter your current password and the new password");

    const problem = passwordProblem(newPassword);
    if (problem) return fail(problem, 400, { fields: { newPassword: problem } });
    if (newPassword === currentPassword) {
      return fail("The new password must be different from the current password", 400, { fields: { newPassword: "The new password must be different from the current password" } });
    }

    await connectDB();
    const withHash = await User.findById(user._id).select("+passwordHash"); // hidden by default
    if (!withHash) return fail("No user is logged in. Please log in.", 401, { loggedIn: false });

    if (!(await verifyPassword(currentPassword, withHash.passwordHash))) {
      wrongCurrent.hit(String(user._id));
      return fail("Current password is incorrect", 400, { fields: { currentPassword: "Current password is incorrect" } });
    }

    // One atomic step: only works while this token is still the valid one, so two requests cannot both win
    const updated = await User.findOneAndUpdate(
      { _id: user._id, blocked: { $ne: true }, tokenVersion: user.tokenVersion ?? 0 },
      { $set: { passwordHash: await hashPassword(newPassword) }, $inc: { tokenVersion: 1 } },
      { new: true }
    );
    if (!updated) return fail("No user is logged in. Please log in.", 401, { loggedIn: false });

    wrongCurrent.reset(String(user._id));
    const token = await createSession("user", String(updated._id), body.remember !== false, updated.tokenVersion ?? 0);
    return ok({ message: "Password changed successfully", token }); // the old token no longer works, save this one
  } catch (err) {
    return serverError(err);
  }
}