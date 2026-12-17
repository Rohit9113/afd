/**
 * FILE PATH: app/api/cart/quote/route.ts
 * Public: NO login needed (the cart can be priced before login).
 *
 * POST /api/cart/quote   body: { "items": [ { "id": "<product id>", "qty": 2 } ] }
 *   Prices the cart from the database: current price, stock, shipping and total.
 *   Prices sent by the browser are ignored.
 */
import { connectDB } from "@/lib/db";
import { fail, ok, readJson, serverError } from "@/lib/http";
import { parseCartLines, quoteCart } from "@/lib/cart";

export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    if (!body) return fail("Invalid request");

    const parsed = parseCartLines(body);
    if ("error" in parsed) return fail(parsed.error);

    await connectDB();
    return ok({ ...(await quoteCart(parsed.lines)) });
  } catch (err) {
    return serverError(err);
  }
}