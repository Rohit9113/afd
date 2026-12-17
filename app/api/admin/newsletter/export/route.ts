/**
 * FILE PATH: app/api/admin/newsletter/export/route.ts
 * Auth:      header "Authorization: Bearer <admin token>" (required)
 *
 * GET /api/admin/newsletter/export   -> a CSV file: email,subscribed_at (newest first)
 *     query: q (same search as the list: only the matching emails are exported)
 *
 * A link in the browser cannot send the token header, so the frontend must call this with fetch(),
 * then turn the answer into a file:  const blob = await res.blob();  (then download it).
 */
import { connection } from "next/server";
import { connectDB } from "@/lib/db";
import { fail, serverError } from "@/lib/http";
import { searchFilter, subscribersCsv } from "@/lib/newsletter";
import { getCurrentAdmin } from "@/lib/session";
import Subscriber from "@/models/Subscriber";

const MAX_ROWS = 50_000;

export async function GET(request: Request) {
  await connection();
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return fail("No admin is logged in. Please log in.", 401, { loggedIn: false });

    const q = (new URL(request.url).searchParams.get("q") ?? "").trim();
    if (q.length > 60) return fail("Search text is too long");

    await connectDB();
    const rows = await Subscriber.find(searchFilter(q)).sort({ createdAt: -1, _id: -1 }).limit(MAX_ROWS).lean();

    return new Response(subscribersCsv(rows), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="newsletter-subscribers.csv"',
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    return serverError(err);
  }
}