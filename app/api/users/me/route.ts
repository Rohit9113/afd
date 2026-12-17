/**
 * FILE PATH: app/api/users/me/route.ts
 * Auth:      header "Authorization: Bearer <customer token>" (required)
 *
 * GET   /api/users/me   -> the logged-in customer, or 401
 * PATCH /api/users/me   -> edit my profile. body: { "name"?: "...", "phone"?: "9876543210" }
 *   Send only what you want to change. The email is the login id and cannot be changed here.
 */
import { connection } from "next/server";
import { connectDB } from "@/lib/db";
import { fail, isDuplicateKeyError, ok, readJson, serverError } from "@/lib/http";
import { getCurrentUser } from "@/lib/session";
import { PHONE_RE } from "@/lib/validate";
import User from "@/models/User";

const notLoggedIn = () => fail("No user is logged in. Please log in.", 401, { loggedIn: false });
const publicUser = (u: { _id: unknown; name: string; email: string; phone: string }) => ({ id: String(u._id), name: u.name, email: u.email, phone: u.phone });

export async function GET() {
  await connection(); // always run per request, never at build time (Next.js 16 Cache Components)
  try {
    const user = await getCurrentUser();
    if (!user) return notLoggedIn(); // not logged in, logged out, blocked, or the token expired
    return ok({ loggedIn: true, message: "User is logged in", user: publicUser(user) });
  } catch (err) {
    return serverError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return notLoggedIn();

    const body = await readJson(request);
    if (!body) return fail("Invalid request");

    // Strict body: only name and phone. Anything else is refused, not silently ignored.
    const allowed = ["name", "phone"];
    const unknown = Object.keys(body).filter((k) => !allowed.includes(k));
    if (unknown.includes("email")) return fail("Your email is your login id and cannot be changed", 400, { fields: { email: "Cannot be changed" } });
    if (unknown.length) return fail(`You can only change: ${allowed.join(", ")}`, 400, { fields: { [unknown[0]]: "Not allowed" } });

    const set: { name?: string; phone?: string } = {};
    const fields: Record<string, string> = {};
    if (body.name !== undefined) {
      const name = typeof body.name === "string" ? body.name.trim() : "";
      if (name.length < 2 || name.length > 60) fields.name = "Please enter your full name";
      else set.name = name;
    }
    if (body.phone !== undefined) {
      const phone = typeof body.phone === "string" ? body.phone.replace(/\s+/g, "") : "";
      if (!PHONE_RE.test(phone)) fields.phone = "Enter a valid 10-digit mobile number";
      else set.phone = phone;
    }
    if (Object.keys(fields).length) return fail(Object.values(fields)[0], 400, { fields });
    if (Object.keys(set).length === 0) return fail("Send a name or a phone number to change");

    await connectDB();
    if (set.phone && set.phone !== user.phone) {
      const taken = await User.exists({ phone: set.phone, _id: { $ne: user._id } });
      if (taken) return fail("This mobile number is already registered", 409, { fields: { phone: "Already registered" } });
    }

    let updated;
    try {
      updated = await User.findOneAndUpdate({ _id: user._id, blocked: { $ne: true }, tokenVersion: user.tokenVersion ?? 0 }, { $set: set }, { new: true, runValidators: true });
    } catch (err) {
      // Two accounts taking the same number at the same moment: the database index rejects the second
      if (isDuplicateKeyError(err)) return fail("This mobile number is already registered", 409, { fields: { phone: "Already registered" } });
      throw err;
    }
    if (!updated) return notLoggedIn();
    return ok({ message: "Profile updated", user: publicUser(updated) });
  } catch (err) {
    return serverError(err);
  }
}