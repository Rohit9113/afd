/**
 * FILE PATH: app/api/newsletter/route.ts
 * Public: NO login needed (the footer "Join" box).
 *
 * POST /api/newsletter   body: { "email": "someone@example.com" }
 *   Always answers the same "Thanks" message for a valid email, whether it was new or already on
 *   the list, so nobody can use this box to find out who is subscribed.
 */
import { connectDB } from "@/lib/db";
import { clientIp, fail, isDuplicateKeyError, ok, readJson, serverError, str, tooManyRequests } from "@/lib/http";
import { createLimiter } from "@/lib/rateLimit";
import { isEmail, normalizeEmail } from "@/lib/validate";
import Subscriber from "@/models/Subscriber";

// Every attempt counts: 10 per IP per hour, and 3 per email per hour
const perIp = createLimiter("newsletter-ip", 10, 60 * 60 * 1000);
const perEmail = createLimiter("newsletter-email", 3, 60 * 60 * 1000);

export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    if (!body) return fail("Invalid request");

    const ip = clientIp(request);
    const ipLimit = perIp.check(ip);
    if (ipLimit.blocked) return tooManyRequests(ipLimit.retryAfterSeconds);
    perIp.hit(ip);

    const email = normalizeEmail(str(body.email));
    if (!isEmail(email)) return fail("Enter a valid email address", 400, { fields: { email: "Enter a valid email address" } });

    const emailLimit = perEmail.check(email);
    if (emailLimit.blocked) return tooManyRequests(emailLimit.retryAfterSeconds);
    perEmail.hit(email);

    await connectDB();
    try {
      // One step: add it if it is not there. Already subscribed = nothing changes.
      await Subscriber.updateOne({ email }, { $setOnInsert: { email } }, { upsert: true });
    } catch (err) {
      if (!isDuplicateKeyError(err)) throw err; // two clicks at the same moment: it is already there, fine
    }
    return ok({ message: "Thanks for subscribing!" });
  } catch (err) {
    return serverError(err);
  }
}