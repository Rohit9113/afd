/**
 * FILE PATH: app/api/pages/contact/route.ts
 * Public: NO login needed (website ka /contact page yahi bulata hai).
 *
 * GET /api/pages/contact -> { contact: { email, phone, whatsapp, address, hours, intro } }
 */
import { connection } from "next/server";
import { connectDB } from "@/lib/db";
import { getContact } from "@/lib/contactInfo";
import { ok, serverError } from "@/lib/http";

export async function GET() {
  await connection(); // hamesha request par chale, build time par kabhi nahi (Next.js 16 Cache Components)
  try {
    await connectDB();
    const { email, phone, whatsapp, address, hours, intro } = await getContact();
    return ok({ contact: { email, phone, whatsapp, address, hours, intro } });
  } catch (err) {
    return serverError(err);
  }
}