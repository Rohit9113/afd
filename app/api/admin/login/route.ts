/**
 * FILE PATH: app/api/admin/login/route.ts
 * URL:       POST /api/admin/login
 * Body:      { "email": "...", "password": "..." }
 */
import { connectDB } from "@/lib/db";
import { clientIp, fail, ok, readJson, serverError, str, tooManyRequests } from "@/lib/http";
import { verifyPassword } from "@/lib/password";
import { createLimiter } from "@/lib/rateLimit";
import { createSession } from "@/lib/session";
import { isEmail, normalizeEmail } from "@/lib/validate";
import Admin from "@/models/Admin";

// Wrong passwords per 15 minutes: 5 per email+IP, 10 per email (any IP), 30 per IP.
// The "per email" counter still works when someone fakes the IP header to dodge the other two.
const perAccount = createLimiter("admin-login", 5, 15 * 60 * 1000);
const perEmail = createLimiter("admin-login-email", 10, 15 * 60 * 1000);
const perIp = createLimiter("admin-login-ip", 30, 15 * 60 * 1000);

export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    if (!body) return fail("Invalid request");

    const email = normalizeEmail(str(body.email));
    const password = str(body.password);
    if (!isEmail(email) || !password) return fail("Enter your email and password");

    const ip = clientIp(request);
    const accountKey = `${ip}:${email}`;
    const blocked = [perAccount.check(accountKey), perEmail.check(email), perIp.check(ip)].find((r) => r.blocked);
    if (blocked) return tooManyRequests(blocked.retryAfterSeconds);

    await connectDB();
    const admin = await Admin.findOne({ email }).select("+passwordHash");
    const passwordOk = await verifyPassword(password, admin?.passwordHash);

    if (!admin || !passwordOk) {
      perAccount.hit(accountKey);
      perEmail.hit(email);
      perIp.hit(ip);
      // Same message for "no such admin" and "wrong password"
      return fail("Incorrect email or password", 401);
    }
    if (!admin.active) return fail("This admin account is disabled", 403);

    perAccount.reset(accountKey);
    perEmail.reset(email);

    // One atomic step: raise tokenVersion (this kills every older token of this admin) and note the login time
    const fresh = await Admin.findByIdAndUpdate(
      admin._id,
      { $inc: { tokenVersion: 1 }, $set: { lastLoginAt: new Date() } },
      { new: true }
    );
    if (!fresh) return fail("Incorrect email or password", 401);
    const token = await createSession("admin", String(fresh._id), true, fresh.tokenVersion);

    return ok({
      token,
      role: fresh.role, // "SuperAdmin" or "Manager"
      admin: { id: String(fresh._id), name: fresh.name, email: fresh.email, role: fresh.role },
    });
  } catch (err) {
    return serverError(err);
  }
}