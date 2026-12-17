/**
 * FILE PATH: app/api/admin/customers/route.ts
 * Auth:      header "Authorization: Bearer <admin token>" (required)
 *
 * GET /api/admin/customers   -> list customers (search, filter, pages) with their order totals
 *     query: q (name, email or phone), blocked (true/false), sort (newest/oldest/name), page, limit
 */
import { connection } from "next/server";
import type { SortOrder } from "mongoose";
import { connectDB } from "@/lib/db";
import { serializeCustomer, statsFor, statsOrEmpty } from "@/lib/customers";
import { fail, ok, serverError } from "@/lib/http";
import { getCurrentAdmin } from "@/lib/session";
import User from "@/models/User";

const SORTS: Record<string, Record<string, SortOrder>> = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  name: { name: 1, _id: 1 },
};

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function GET(request: Request) {
  await connection(); // always run per request, never at build time (Next.js 16 Cache Components)
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return fail("No admin is logged in. Please log in.", 401, { loggedIn: false });

    const params = new URL(request.url).searchParams;
    const filter: Record<string, unknown> = {};

    const q = (params.get("q") ?? "").trim();
    if (q.length > 60) return fail("Search text is too long");
    if (q) {
      const rx = { $regex: escapeRegex(q), $options: "i" };
      filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
    }

    const blocked = params.get("blocked");
    if (blocked) {
      if (blocked !== "true" && blocked !== "false") return fail("blocked must be true or false");
      filter.blocked = blocked === "true" ? true : { $ne: true };
    }

    const sort = SORTS[params.get("sort") ?? "newest"];
    if (!sort) return fail(`sort must be one of: ${Object.keys(SORTS).join(", ")}`);

    const page = Number(params.get("page") ?? 1);
    const limit = Number(params.get("limit") ?? 20);
    if (!Number.isInteger(page) || page < 1) return fail("page must be a whole number, 1 or more");
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) return fail("limit must be a whole number from 1 to 100");

    await connectDB();
    const [total, found, blockedCount, all] = await Promise.all([
      User.countDocuments(filter),
      User.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      User.countDocuments({ blocked: true }),
      User.estimatedDocumentCount(),
    ]);
    const stats = await statsFor(found.map((u) => u._id));

    return ok({
      customers: found.map((u) => serializeCustomer(u, statsOrEmpty(stats, u._id))),
      counts: { all, blocked: blockedCount, active: all - blockedCount }, // for the filter tabs
      pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (err) {
    return serverError(err);
  }
}