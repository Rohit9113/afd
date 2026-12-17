/**
 * FILE PATH: app/api/users/orders/route.ts
 * Auth:      header "Authorization: Bearer <customer token>" (required)
 *
 * GET  /api/users/orders   -> my orders, newest first (query: status, page, limit)
 * POST /api/users/orders   -> place an order
 *   body: { "items": [ { "id": "<product id>", "qty": 2 } ], "addressId": "<my address id>", "paymentMethod": "cod" }
 *
 * Prices, stock and shipping are taken from the database. Anything else the browser sends
 * (price, total ...) is ignored. Stock is reduced in the same request, so the last piece
 * can never be sold twice.
 */
import { connection } from "next/server";
import { randomInt } from "node:crypto";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { parseCartLines, quoteCart } from "@/lib/cart";
import { fail, isDuplicateKeyError, ok, readJson, serverError, str, tooManyRequests } from "@/lib/http";
import { ENABLED_PAYMENT_METHODS, ORDER_STATUSES } from "@/lib/orderStatus";
import { createLimiter } from "@/lib/rateLimit";
import { getCurrentUser } from "@/lib/session";
import { serializeUserOrder } from "@/lib/userOrders";
import { isObjectId } from "@/lib/validate";
import Address from "@/models/Address";
import Order from "@/models/Order";
import Product from "@/models/Product";

// Every attempt counts: 20 per customer per hour (stops scripts from flooding orders)
const perUser = createLimiter("order-place", 20, 60 * 60 * 1000);

const notLoggedIn = () => fail("No user is logged in. Please log in.", 401, { loggedIn: false });

export async function GET(request: Request) {
  await connection(); // always run per request, never at build time (Next.js 16 Cache Components)
  try {
    const user = await getCurrentUser();
    if (!user) return notLoggedIn();

    const params = new URL(request.url).searchParams;
    const filter: Record<string, unknown> = { user: user._id }; // only MY orders

    const status = params.get("status");
    if (status) {
      if (!(ORDER_STATUSES as readonly string[]).includes(status)) return fail(`status must be one of: ${ORDER_STATUSES.join(", ")}`);
      filter.status = status;
    }
    const page = Number(params.get("page") ?? 1);
    const limit = Number(params.get("limit") ?? 10);
    if (!Number.isInteger(page) || page < 1) return fail("page must be a whole number, 1 or more");
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) return fail("limit must be a whole number from 1 to 50");

    await connectDB();
    const [total, found] = await Promise.all([
      Order.countDocuments(filter),
      Order.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);
    return ok({ orders: found.map(serializeUserOrder), pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) } });
  } catch (err) {
    return serverError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return notLoggedIn();

    const limit = perUser.check(String(user._id));
    if (limit.blocked) return tooManyRequests(limit.retryAfterSeconds);
    perUser.hit(String(user._id));

    const body = await readJson(request);
    if (!body) return fail("Invalid request");

    const parsed = parseCartLines(body);
    if ("error" in parsed) return fail(parsed.error);
    if (parsed.lines.length === 0) return fail("Your cart is empty");

    const fields: Record<string, string> = {};
    if (!isObjectId(body.addressId)) fields.addressId = "Choose a delivery address";
    const method = str(body.paymentMethod);
    if (!ENABLED_PAYMENT_METHODS.includes(method)) fields.paymentMethod = "Only Cash on Delivery is available right now";
    if (Object.keys(fields).length) return fail(Object.values(fields)[0], 400, { fields });

    await connectDB();

    // The address must be MINE. Someone else's address looks exactly like one that does not exist.
    const address = await Address.findOne({ _id: body.addressId as string, user: user._id }).lean();
    if (!address) return fail("Address not found", 404, { fields: { addressId: "Choose a delivery address" } });

    // Price the cart from the database. Every line must be buyable.
    const quote = await quoteCart(parsed.lines);
    if (!quote.canCheckout) {
      return fail("Some items in your cart are not available. Please review your cart.", 409, { items: quote.items, summary: quote.summary, canCheckout: false });
    }

    // Take the stock first. Each step only succeeds while enough is left, so two customers can never
    // buy the same last piece. If one line fails, the lines already taken are put back.
    const taken: { id: string; qty: number }[] = [];
    const giveBack = () => (taken.length ? Product.bulkWrite(taken.map((t) => ({ updateOne: { filter: { _id: t.id }, update: { $inc: { stock: t.qty } } } }))) : Promise.resolve());
    for (const line of quote.items) {
      const res = await Product.updateOne({ _id: line.id, active: true, stock: { $gte: line.qty } }, { $inc: { stock: -line.qty } });
      if (res.modifiedCount !== 1) {
        await giveBack();
        const fresh = await quoteCart(parsed.lines);
        return fail("Some items just went out of stock. Please review your cart.", 409, { items: fresh.items, summary: fresh.summary, canCheckout: fresh.canCheckout });
      }
      taken.push({ id: line.id, qty: line.qty });
    }

    const now = new Date();
    const doc = {
      user: user._id,
      customer: { name: address.fullName, email: user.email, phone: address.phone },
      address: { line1: address.line1, line2: address.line2 ?? "", city: address.city, state: address.state, pincode: address.pincode },
      items: quote.items.map((l) => ({
        product: new mongoose.Types.ObjectId(l.id),
        name: l.name,
        size: l.size,
        price: l.price,
        qty: l.qty,
        emoji: l.emoji,
        color: l.color,
        image: l.image,
      })),
      subtotal: quote.summary.subtotal,
      shipping: quote.summary.shipping,
      total: quote.summary.total,
      payment: { method: "cod" as const, paid: false, detail: "" },
      status: "placed" as const,
      statusHistory: [{ status: "placed" as const, at: now }],
    };

    try {
      for (let attempt = 0; attempt < 5; attempt++) {
        try {
          const order = await Order.create({ ...doc, orderNumber: `ORD${randomInt(10_000_000, 100_000_000)}` });
          return ok({ message: "Order placed", order: serializeUserOrder(order) }, 201);
        } catch (err) {
          if (!isDuplicateKeyError(err)) throw err; // an order number that already exists: draw another one
        }
      }
      throw new Error("Could not create a unique order number");
    } catch (err) {
      await giveBack(); // the order was not saved: the stock goes back
      throw err;
    }
  } catch (err) {
    return serverError(err);
  }
}