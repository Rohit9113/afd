/**
 * FILE PATH: app/api/pages/about/route.ts
 * Public: NO login needed (website ka /about page yahi bulata hai).
 *
 * GET /api/pages/about -> { about: { title, story, values: [{ emoji, title, text }] } }
 */
import { connection } from "next/server";
import { connectDB } from "@/lib/db";
import { ok, serverError } from "@/lib/http";
import { getAbout } from "@/lib/pages";

export async function GET() {
  await connection(); // hamesha request par chale, build time par kabhi nahi (Next.js 16 Cache Components)
  try {
    await connectDB();
    const { title, story, values } = await getAbout();
    return ok({ about: { title, story, values } });
  } catch (err) {
    return serverError(err);
  }
}