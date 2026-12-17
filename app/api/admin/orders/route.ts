/**
 * FILE PATH: app/api/admin/orders/route.ts
 * Auth:      header "Authorization: Bearer <admin token>" (required)
 *
 * GET /api/admin/orders   -> list orders (search, filters, pages) + how many orders are in each status
 *     query: q (order number, customer name, email or phone), status, paid (true/false),
 *            sort (newest/oldest/total_asc/total_desc), page, limit
 */
import { connection } from "next/server";
import type { SortOrder } from "mongoose";
import { connectDB } from "@/lib/db";
import { fail, ok, serverError } from "@/lib/http";
import { serializeOrder } from "@/lib/orders";
import { ORDER_STATUSES } from "@/lib/orderStatus";
import { getCurrentAdmin } from "@/lib/session";
import Order from "@/models/Order";

const SORTS: Record<string, Record<string, SortOrder>> = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  total_asc: { total: 1, _id: 1 },
  total_desc: { total: -1, _id: 1 },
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
      filter.$or = [{ orderNumber: rx }, { "customer.name": rx }, { "customer.email": rx }, { "customer.phone": rx }];
    }

    const status = params.get("status");
    if (status) {
      if (!(ORDER_STATUSES as readonly string[]).includes(status)) return fail(`status must be one of: ${ORDER_STATUSES.join(", ")}`);
      filter.status = status;
    }

    const paid = params.get("paid");
    if (paid) {
      if (paid !== "true" && paid !== "false") return fail("paid must be true or false");
      filter["payment.paid"] = paid === "true";
    }

    const sort = SORTS[params.get("sort") ?? "newest"];
    if (!sort) return fail(`sort must be one of: ${Object.keys(SORTS).join(", ")}`);

    const page = Number(params.get("page") ?? 1);
    const limit = Number(params.get("limit") ?? 20);
    if (!Number.isInteger(page) || page < 1) return fail("page must be a whole number, 1 or more");
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) return fail("limit must be a whole number from 1 to 100");

    await connectDB();
    const [total, found, grouped] = await Promise.all([
      Order.countDocuments(filter),
      Order.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Order.aggregate<{ _id: string; n: number }>([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
    ]);

    // For the status tabs: every status always present, even with 0
    const counts: Record<string, number> = { all: 0 };
    for (const s of ORDER_STATUSES) counts[s] = 0;
    for (const g of grouped) {
      counts[g._id] = g.n;
      counts.all += g.n;
    }

    return ok({
      orders: found.map(serializeOrder),
      counts,
      pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (err) {
    return serverError(err);
  }
}