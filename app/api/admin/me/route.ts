/**
 * FILE PATH: app/api/admin/me/route.ts
 * URL:       GET /api/admin/me   -> the logged-in admin, or 401
 *
 * Copy this pattern at the top of every admin-only API route:
 *   await connection();                      // GET routes only (see the import below)
 *   const admin = await getCurrentAdmin();
 *   if (!admin) return unauthorized();
 */
import { connection } from "next/server";
import { fail, ok, serverError } from "@/lib/http";
import { getCurrentAdmin } from "@/lib/session";

export async function GET() {
  await connection(); // always run per request, never at build time (Next.js 16 Cache Components)
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      // Not logged in, logged out, or the token expired
      return fail("No admin is logged in. Please log in.", 401, { loggedIn: false });
    }
    return ok({ loggedIn: true, message: "Admin is logged in", admin: { id: String(admin._id), name: admin.name, email: admin.email, role: admin.role } });
  } catch (err) {
    return serverError(err);
  }
}