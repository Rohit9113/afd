/**
 * FILE PATH: app/api/users/login/route.ts
 * URL:       POST /api/users/login
 * Body:      { "identifier": "email or 10-digit mobile", "password": "...", "remember": true }
 */
import { connectDB } from "@/lib/db";
import { clientIp, fail, ok, readJson, serverError, str, tooManyRequests } from "@/lib/http";
import { verifyPassword } from "@/lib/password";
import { createLimiter } from "@/lib/rateLimit";
import { createSession } from "@/lib/session";
import { normalizeEmail } from "@/lib/validate";
import User from "@/models/User";

// Wrong passwords per 15 minutes: 5 per login+IP, 15 per login (any IP), 30 per IP.
// The "per login" counter still works when someone fakes the IP header to dodge the other two.
const perAccount = createLimiter("user-login", 5, 15 * 60 * 1000);
const perIdentifier = createLimiter("user-login-id", 15, 15 * 60 * 1000);
const perIp = createLimiter("user-login-ip", 30, 15 * 60 * 1000);

export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    if (!body) return fail("Invalid request");

    // The customer can type an email or a mobile number
    const raw = str(body.identifier).trim();
    const password = str(body.password);
    if (!raw || !password) return fail("Enter your email or mobile number and password");

    const byEmail = raw.includes("@");
    const identifier = byEmail ? normalizeEmail(raw) : raw.replace(/\s+/g, "");

    const ip = clientIp(request);
    const accountKey = `${ip}:${identifier}`;
    const blocked = [perAccount.check(accountKey), perIdentifier.check(identifier), perIp.check(ip)].find((r) => r.blocked);
    if (blocked) return tooManyRequests(blocked.retryAfterSeconds);

    await connectDB();
    const user = await User.findOne(byEmail ? { email: identifier } : { phone: identifier }).select("+passwordHash");
    const passwordOk = await verifyPassword(password, user?.passwordHash);

    if (!user || !passwordOk) {
      perAccount.hit(accountKey);
      perIdentifier.hit(identifier);
      perIp.hit(ip);
      return fail("Incorrect email/mobile number or password", 401);
    }
    if (user.blocked) return fail("This account has been blocked. Please contact support.", 403);

    perAccount.reset(accountKey);
    perIdentifier.reset(identifier);

    // One atomic step: raise tokenVersion (this kills every older token of this customer) and note the login time
    const fresh = await User.findByIdAndUpdate(
      user._id,
      { $inc: { tokenVersion: 1 }, $set: { lastLoginAt: new Date() } },
      { new: true }
    );
    if (!fresh) return fail("Incorrect email/mobile number or password", 401);
    const token = await createSession("user", String(fresh._id), body.remember === true, fresh.tokenVersion);

    return ok({
      token,
      role: "user",
      user: { id: String(fresh._id), name: fresh.name, email: fresh.email, phone: fresh.phone },
    });
  } catch (err) {
    return serverError(err);
  }
}