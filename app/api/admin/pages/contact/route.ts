/**
 * FILE PATH: app/api/admin/pages/contact/route.ts
 * Auth:      header "Authorization: Bearer <admin token>" (required). SuperAdmin aur Manager dono.
 *
 * GET /api/admin/pages/contact -> { contact: { email, phone, whatsapp, address, hours, intro, updatedAt } }
 * PUT /api/admin/pages/contact -> body: { email, phone, whatsapp, address, hours, intro }
 */
import { connection } from "next/server";
import { connectDB } from "@/lib/db";
import { getContact, parseContact } from "@/lib/contactInfo";
import { fail, isDuplicateKeyError, ok, readJson, serverError } from "@/lib/http";
import { firstProblem } from "@/lib/products";
import { getCurrentAdmin } from "@/lib/session";
import ContactInfo from "@/models/ContactInfo";

const notLoggedIn = () => fail("No admin is logged in. Please log in.", 401, { loggedIn: false });

export async function GET() {
  await connection();
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return notLoggedIn();

    await connectDB();
    return ok({ contact: await getContact() });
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

    const { value, fields } = parseContact(body);
    if (Object.keys(fields).length) return fail(firstProblem(fields), 400, { fields });

    await connectDB();
    try {
      await ContactInfo.findOneAndUpdate({ key: "site" }, { $set: value }, { upsert: true, new: true });
    } catch (err) {
      if (!isDuplicateKeyError(err)) throw err;
      await ContactInfo.updateOne({ key: "site" }, { $set: value }); // do saves ek saath: bas update kar do
    }

    return ok({ message: "Contact details saved", contact: await getContact() });
  } catch (err) {
    return serverError(err);
  }
}