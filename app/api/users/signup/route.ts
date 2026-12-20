/**
 * FILE PATH: app/api/users/signup/route.ts
 * URL:       POST /api/users/signup
 * Body:      { "name": "...", "email": "...", "phone": "9876543210", "password": "...", "remember": true }
 */
import { connectDB } from "@/lib/db";
import { clientIp, fail, isDuplicateKeyError, ok, readJson, serverError, str, tooManyRequests } from "@/lib/http";
import { hashPassword } from "@/lib/password";
import { createLimiter } from "@/lib/rateLimit";
import { createSession } from "@/lib/session";
import { PHONE_RE, isEmail, normalizeEmail, passwordProblem } from "@/lib/validate";
import User from "@/models/User";

// At most 10 signups per IP per hour (stops bots from creating thousands of accounts)
const signups = createLimiter("user-signup", 10, 60 * 60 * 1000);

export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    if (!body) return fail("Invalid request");

    const ip = clientIp(request);
    const limit = signups.check(ip);
    if (limit.blocked) return tooManyRequests(limit.retryAfterSeconds);
    signups.hit(ip);

    const name = str(body.name).trim();
    const email = normalizeEmail(str(body.email));
    const phone = str(body.phone).trim();
    const password = str(body.password);

    // Check every field and report all problems at once
    const fields: Record<string, string> = {};
    if (name.length < 2 || name.length > 60) fields.name = "Please enter your full name";
    if (!isEmail(email)) fields.email = "Enter a valid email address";
    if (!PHONE_RE.test(phone)) fields.phone = "Enter a valid 10-digit mobile number";
    const passwordError = passwordProblem(password);
    if (passwordError) fields.password = passwordError;
    if (Object.keys(fields).length) return fail(Object.values(fields)[0], 400, { fields });

    await connectDB();

    const existing = await User.findOne({ $or: [{ email }, { phone }] }).select("email");
    if (existing) {
      return fail(
        existing.email === email
          ? "This email is already registered. Please log in."
          : "This mobile number is already registered. Please log in.",
        409
      );
    }

    let user;
    try {
      user = await User.create({ name, email, phone, passwordHash: await hashPassword(password) });
    } catch (err) {
      // Two signups with the same email at the same moment: the database index rejects the second
      if (isDuplicateKeyError(err)) return fail("This email or mobile number is already registered. Please log in.", 409);
      throw err;
    }

    // The token carries the account's CURRENT tokenVersion (0 for a new account); the frontend sends it as "Authorization: Bearer ..."
    const token = await createSession("user", String(user._id), body.remember !== false, user.tokenVersion ?? 0);
    return ok(
      { token, role: "user", user: { id: String(user._id), name: user.name, email: user.email, phone: user.phone } },
      201
    );
  } catch (err) {
    return serverError(err);
  }
}