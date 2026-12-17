/**
 * FILE PATH: app/api/admin/newsletter/route.ts
 * Auth:      header "Authorization: Bearer <admin token>" (required)
 *
 * GET /api/admin/newsletter   -> people who joined from the website footer
 *     query: q (part of an email), sort (newest/oldest), page, limit
 */
import { connection } from "next/server";
import type { SortOrder } from "mongoose";
import { connectDB } from "@/lib/db";
import { fail, ok, serverError } from "@/lib/http";
import { searchFilter, serializeSubscriber } from "@/lib/newsletter";
import { getCurrentAdmin } from "@/lib/session";
import Subscriber from "@/models/Subscriber";

const SORTS: Record<string, Record<string, SortOrder>> = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
};

export async function GET(request: Request) {
  await connection(); // always run per request, never at build time (Next.js 16 Cache Components)
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return fail("No admin is logged in. Please log in.", 401, { loggedIn: false });

    const params = new URL(request.url).searchParams;
    const q = (params.get("q") ?? "").trim();
    if (q.length > 60) return fail("Search text is too long");

    const sort = SORTS[params.get("sort") ?? "newest"];
    if (!sort) return fail(`sort must be one of: ${Object.keys(SORTS).join(", ")}`);

    const page = Number(params.get("page") ?? 1);
    const limit = Number(params.get("limit") ?? 20);
    if (!Number.isInteger(page) || page < 1) return fail("page must be a whole number, 1 or more");
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) return fail("limit must be a whole number from 1 to 100");

    const filter = searchFilter(q);
    await connectDB();
    const [total, all, found] = await Promise.all([
      Subscriber.countDocuments(filter),
      Subscriber.estimatedDocumentCount(),
      Subscriber.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    return ok({
      subscribers: found.map(serializeSubscriber),
      totalSubscribers: all, // everyone on the list (the "N subscribers" badge)
      pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) }, // total = matches of the search
    });
  } catch (err) {
    return serverError(err);
  }
}