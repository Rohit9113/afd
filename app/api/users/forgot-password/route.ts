/**
 * FILE PATH: app/api/users/forgot-password/route.ts
 * Public:    no login needed.
 *
 * POST /api/users/forgot-password   body: { "email": "you@example.com" }
 *   Emails a reset link that works for 30 minutes and only once.
 *   The answer is ALWAYS the same (200), whether the email is registered or not, so nobody can use this
 *   page to find out who has an account.
 *   Link:  <APP_URL>/reset-password?token=<secret>      (APP_URL in .env.local, e.g. https://www.yourshop.com)
 */
import { after } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { connectDB } from "@/lib/db";
import { clientIp, fail, ok, readJson, serverError, str, tooManyRequests } from "@/lib/http";
import { sendMail } from "@/lib/mail";
import { createLimiter } from "@/lib/rateLimit";
import { isEmail, normalizeEmail } from "@/lib/validate";
import PasswordReset from "@/models/PasswordReset";
import User from "@/models/User";

const RESET_MINUTES = 30;
// Every request counts: 5 per IP and 3 per email per hour (stops mail bombing a customer)
const perIp = createLimiter("forgot-ip", 5, 60 * 60 * 1000);
const perEmail = createLimiter("forgot-email", 3, 60 * 60 * 1000);

const SAME_ANSWER = "If this email is registered, a reset link has been sent. It works for 30 minutes.";

export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    if (!body) return fail("Invalid request");

    const email = normalizeEmail(str(body.email));
    if (!isEmail(email)) return fail("Enter a valid email address", 400, { fields: { email: "Enter a valid email address" } });

    const ip = clientIp(request);
    const a = perIp.check(ip);
    if (a.blocked) return tooManyRequests(a.retryAfterSeconds);
    const b = perEmail.check(email);
    if (b.blocked) return tooManyRequests(b.retryAfterSeconds);
    perIp.hit(ip);
    perEmail.hit(email);

    await connectDB();
    const user = await User.findOne({ email }).select("name email blocked");
    if (user && !user.blocked) {
      const secret = randomBytes(32).toString("hex");
      await PasswordReset.deleteMany({ user: user._id }); // only the newest link works
      await PasswordReset.create({ user: user._id, tokenHash: createHash("sha256").update(secret).digest("hex"), expiresAt: new Date(Date.now() + RESET_MINUTES * 60 * 1000) });

      const base = (process.env.APP_URL?.trim() || "http://localhost:3000").replace(/\/+$/, "");
      const link = `${base}/reset-password?token=${secret}`;
      // Sent after the answer is returned, so a slow mail server cannot reveal whether the email exists
      after(() =>
        sendMail({
          to: user.email,
          subject: "Reset your AM Brand password",
          text: `Hi ${user.name},\n\nUse this link to set a new password. It works for ${RESET_MINUTES} minutes and only once:\n\n${link}\n\nIf you did not ask for this, ignore this email. Your password stays the same.\n`,
        })
      );
    }
    return ok({ message: SAME_ANSWER });
  } catch (err) {
    return serverError(err);
  }
}