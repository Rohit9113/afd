/**
 * FILE PATH: app/api/admin/managers/route.ts
 * Auth:      header "Authorization: Bearer <SuperAdmin token>" (a Manager gets 403)
 *
 * GET  /api/admin/managers   -> all Managers (query: q = name or email, page, limit)
 * POST /api/admin/managers   -> add a Manager. body: { "name", "email", "password" }
 */
import { connection } from "next/server";
import { connectDB } from "@/lib/db";
import { getAdminWithRole } from "@/lib/adminAuth";
import { fail, isDuplicateKeyError, ok, readJson, serverError } from "@/lib/http";
import { MAX_MANAGERS, parseManager, serializeManager } from "@/lib/managers";
import { hashPassword } from "@/lib/password";
import { firstProblem } from "@/lib/products";
import Admin from "@/models/Admin";

const notLoggedIn = () => fail("No admin is logged in. Please log in.", 401, { loggedIn: false });
const notAllowed = () => fail("Only the SuperAdmin can manage managers", 403);
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function GET(request: Request) {
  await connection(); // always run per request, never at build time (Next.js 16 Cache Components)
  try {
    const who = await getAdminWithRole();
    if (!who) return notLoggedIn();
    if (!who.isSuperAdmin) return notAllowed();

    const params = new URL(request.url).searchParams;
    const filter: Record<string, unknown> = { role: "Manager" };

    const q = (params.get("q") ?? "").trim();
    if (q.length > 60) return fail("Search text is too long");
    if (q) {
      const rx = { $regex: escapeRegex(q), $options: "i" };
      filter.$or = [{ name: rx }, { email: rx }];
    }

    const page = Number(params.get("page") ?? 1);
    const limit = Number(params.get("limit") ?? 20);
    if (!Number.isInteger(page) || page < 1) return fail("page must be a whole number, 1 or more");
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) return fail("limit must be a whole number from 1 to 100");

    await connectDB();
    const [total, all, found] = await Promise.all([
      Admin.countDocuments(filter),
      Admin.countDocuments({ role: "Manager" }),
      Admin.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    return ok({
      managers: found.map(serializeManager),
      totalManagers: all,
      pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (err) {
    return serverError(err);
  }
}

export async function POST(request: Request) {
  try {
    const who = await getAdminWithRole();
    if (!who) return notLoggedIn();
    if (!who.isSuperAdmin) return notAllowed();

    const body = await readJson(request);
    if (!body) return fail("Invalid request");

    const { name, email, password, fields } = parseManager(body);
    if (Object.keys(fields).length) return fail(firstProblem(fields), 400, { fields });

    await connectDB();
    if ((await Admin.countDocuments({ role: "Manager" })) >= MAX_MANAGERS) {
      return fail(`You can have at most ${MAX_MANAGERS} managers`, 409);
    }
    const taken = "An admin with this email already exists";
    if (await Admin.exists({ email })) return fail(taken, 409, { fields: { email: taken } });

    try {
      // The role is always Manager here. A body can never create a SuperAdmin.
      const manager = await Admin.create({ name, email, passwordHash: await hashPassword(password), role: "Manager" });
      return ok({ message: "Manager added", manager: serializeManager(manager) }, 201);
    } catch (err) {
      if (isDuplicateKeyError(err)) return fail(taken, 409, { fields: { email: taken } });
      throw err;
    }
  } catch (err) {
    return serverError(err);
  }
}