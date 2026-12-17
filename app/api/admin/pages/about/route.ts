/**
 * FILE PATH: app/api/admin/pages/about/route.ts
 * Auth:      header "Authorization: Bearer <admin token>" (required). SuperAdmin aur Manager dono.
 *
 * GET /api/admin/pages/about -> { about: { title, story, values, updatedAt } }
 * PUT /api/admin/pages/about -> body: { title, story, values: [{ emoji, title, text }] }  (teeno bhejne hain)
 */
import { connection } from "next/server";
import { connectDB } from "@/lib/db";
import { fail, isDuplicateKeyError, ok, readJson, serverError } from "@/lib/http";
import { getAbout, parseAbout } from "@/lib/pages";
import { firstProblem } from "@/lib/products";
import { getCurrentAdmin } from "@/lib/session";
import SitePage from "@/models/SitePage";

const notLoggedIn = () => fail("No admin is logged in. Please log in.", 401, { loggedIn: false });

export async function GET() {
  await connection();
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return notLoggedIn();

    await connectDB();
    return ok({ about: await getAbout() });
  } catch (err) {
    return serverError(err);
  }
}

export async function PUT(request: Request) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return notLoggedIn();

    const body = await readJson(request);
    if (!body) return fail("Invalid request (or the text is too long)");

    const { value, fields } = parseAbout(body);
    if (Object.keys(fields).length) return fail(firstProblem(fields), 400, { fields });

    await connectDB();
    try {
      await SitePage.findOneAndUpdate({ key: "about" }, { $set: value }, { upsert: true, new: true });
    } catch (err) {
      if (!isDuplicateKeyError(err)) throw err;
      await SitePage.updateOne({ key: "about" }, { $set: value }); // do saves ek saath: bas update kar do
    }

    return ok({ message: "About page saved", about: await getAbout() });
  } catch (err) {
    return serverError(err);
  }
}