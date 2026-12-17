/**
 * FILE PATH: app/api/users/reset-password/route.ts
 * Public:    no login needed (the secret from the email is the proof).
 *
 * POST /api/users/reset-password   body: { "token": "<secret from the link>", "newPassword": "..." }
 *   The link works once. On success every old login of this customer stops working (they log in again
 *   with the new password). No token is returned on purpose.
 */
import { createHash } from "node:crypto";
import { connectDB } from "@/lib/db";
import { clientIp, fail, ok, readJson, serverError, str, tooManyRequests } from "@/lib/http";
import { hashPassword } from "@/lib/password";
import { createLimiter } from "@/lib/rateLimit";
import { passwordProblem } from "@/lib/validate";
import PasswordReset from "@/models/PasswordReset";
import User from "@/models/User";

// Wrong or expired links: 10 per IP per 15 minutes (nobody can guess a 64-character secret anyway)
const wrongTries = createLimiter("reset-wrong", 10, 15 * 60 * 1000);

const BAD_LINK = "This reset link is invalid or has expired. Please ask for a new one.";

export async function POST(request: Request) {
  try {
    const ip = clientIp(request);
    const limit = wrongTries.check(ip);
    if (limit.blocked) return tooManyRequests(limit.retryAfterSeconds);

    const body = await readJson(request);
    if (!body) return fail("Invalid request");

    const token = str(body.token);
    const newPassword = str(body.newPassword);
    if (!/^[a-f0-9]{64}$/.test(token)) {
      wrongTries.hit(ip);
      return fail(BAD_LINK, 400);
    }
    const problem = passwordProblem(newPassword);
    if (problem) return fail(problem, 400, { fields: { newPassword: problem } });

    await connectDB();
    // Used up in ONE step: two requests with the same link cannot both succeed
    const used = await PasswordReset.findOneAndDelete({ tokenHash: createHash("sha256").update(token).digest("hex"), expiresAt: { $gt: new Date() } });
    if (!used) {
      wrongTries.hit(ip);
      return fail(BAD_LINK, 400);
    }

    const updated = await User.findOneAndUpdate(
      { _id: used.user, blocked: { $ne: true } },
      { $set: { passwordHash: await hashPassword(newPassword) }, $inc: { tokenVersion: 1 } }, // every old token dies
      { new: true }
    );
    await PasswordReset.deleteMany({ user: used.user });
    if (!updated) return fail(BAD_LINK, 400);

    return ok({ message: "Password changed. Please log in with your new password." });
  } catch (err) {
    return serverError(err);
  }
}