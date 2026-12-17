/**
 * FILE PATH: app/api/shipping/route.ts
 * Public: NO login needed.
 *
 * GET /api/shipping   -> the shipping rule set by the admin in Settings:
 *   shippingFee      charged when the order is below the limit
 *   freeShippingMin  order amount from which shipping is free
 */
import { connection } from "next/server";
import { connectDB } from "@/lib/db";
import { ok, serverError } from "@/lib/http";
import { getSettings } from "@/lib/settings";

export async function GET() {
  await connection();
  try {
    await connectDB();
    const { shippingFee, freeShippingMin } = await getSettings();
    return ok({ shippingFee, freeShippingMin });
  } catch (err) {
    return serverError(err);
  }
}