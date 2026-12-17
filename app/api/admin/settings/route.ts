/**
 * FILE PATH: app/api/admin/settings/route.ts
 * Auth:      header "Authorization: Bearer <admin token>" (required)
 *
 * GET /api/admin/settings   -> shipping settings (defaults until an admin saves them)
 * PUT /api/admin/settings   -> change them. body: { "shippingFee": 49, "freeShippingMin": 499 }
 *                              (send one or both; a value not sent stays as it was)
 */
import { connection } from "next/server";
import { connectDB } from "@/lib/db";
import { fail, ok, readJson, serverError } from "@/lib/http";
import { firstProblem } from "@/lib/products";
import { getSettings, parseSettings } from "@/lib/settings";
import { getCurrentAdmin } from "@/lib/session";
import Settings from "@/models/Settings";

const notLoggedIn = () => fail("No admin is logged in. Please log in.", 401, { loggedIn: false });

export async function GET() {
  await connection(); // always run per request, never at build time (Next.js 16 Cache Components)
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return notLoggedIn();

    await connectDB();
    return ok({ settings: await getSettings() });
  } catch (err) {
    return serverError(err);
  }
}

export async function PUT(request: Request) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return notLoggedIn();

    const body = await readJson(request);
    if (!body) return fail("Invalid request");

    const { set, fields } = parseSettings(body);
    if (Object.keys(fields).length) return fail(firstProblem(fields), 400, { fields });

    await connectDB();
    const current = await getSettings();
    // One document; created on the first save. Two saves at once cannot create two (unique key).
    try {
      await Settings.findOneAndUpdate(
        { key: "site" },
        { $set: { shippingFee: current.shippingFee, freeShippingMin: current.freeShippingMin, ...set }, $setOnInsert: { key: "site" } },
        { upsert: true, new: true }
      );
    } catch (err) {
      if ((err as { code?: number }).code !== 11000) throw err;
      await Settings.updateOne({ key: "site" }, { $set: set }); // lost the creation race: just update
    }

    return ok({ message: "Settings saved", settings: await getSettings() });
  } catch (err) {
    return serverError(err);
  }
}