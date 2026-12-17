/**
 * FILE PATH: lib/cart.ts
 *
 * Cart pricing done on the SERVER. The browser keeps the cart, but it only sends product ids and
 * quantities. Prices, stock and shipping always come from the database, so nobody can change a
 * price by editing the cart in their browser. The "place order" API uses the same function.
 */
import { MAX_CART_QTY } from "./constants";
import { getSettings } from "./settings";
import { isObjectId } from "./validate";
import Product from "@/models/Product";

export const MAX_CART_LINES = 50;

export type CartLineInput = { id: string; qty: number };

/**
 * Checks { items: [ { id, qty } ] }. Any other field in an item (price, name...) is IGNORED.
 * Returns the lines, or an error message.
 */
export function parseCartLines(body: Record<string, unknown>): { lines: CartLineInput[] } | { error: string } {
  const items = body.items;
  if (!Array.isArray(items)) return { error: "Send { \"items\": [ { \"id\": \"...\", \"qty\": 1 } ] }" };
  if (items.length > MAX_CART_LINES) return { error: `A cart can have at most ${MAX_CART_LINES} different products` };

  const lines: CartLineInput[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return { error: "Every cart item must be { \"id\": \"...\", \"qty\": 1 }" };
    const { id, qty } = item as Record<string, unknown>;
    if (!isObjectId(id)) return { error: "A cart item has an invalid product id" };
    if (typeof qty !== "number" || !Number.isInteger(qty) || qty < 1 || qty > MAX_CART_QTY) {
      return { error: `Quantity must be a whole number from 1 to ${MAX_CART_QTY}` };
    }
    const key = id.toLowerCase();
    if (seen.has(key)) return { error: "The same product is listed twice. Send it once with the total quantity." };
    seen.add(key);
    lines.push({ id: key, qty });
  }
  return { lines };
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export type LineIssue = "unavailable" | "out_of_stock" | "limited_stock" | null;

/** Prices the cart from the database. Call connectDB() first. */
export async function quoteCart(lines: CartLineInput[]) {
  const products = lines.length ? await Product.find({ _id: { $in: lines.map((l) => l.id) } }).lean() : [];
  const byId = new Map(products.map((p) => [String(p._id), p]));
  const settings = await getSettings();

  const out = lines.map((l) => {
    const p = byId.get(l.id);
    if (!p || p.active === false) {
      // deleted or hidden by the admin
      return { id: l.id, name: "", size: "", price: 0, oldPrice: null as number | null, image: "", emoji: "", color: "", qty: l.qty, lineTotal: 0, available: false, issue: "unavailable" as LineIssue };
    }
    const issue: LineIssue = p.stock <= 0 ? "out_of_stock" : p.stock < l.qty ? "limited_stock" : null;
    return {
      id: l.id,
      name: p.name,
      size: p.size,
      price: p.price,
      oldPrice: p.oldPrice && p.oldPrice > p.price ? p.oldPrice : null,
      image: p.image ?? "",
      emoji: p.emoji,
      color: p.color ?? "",
      qty: l.qty,
      lineTotal: r2(p.price * l.qty),
      available: issue === null,
      issue,
      ...(issue === "limited_stock" ? { availableQty: p.stock } : {}), // "only 3 left"
    };
  });

  // Only lines that can really be bought count towards the totals
  const buyable = out.filter((l) => l.available);
  const subtotal = r2(buyable.reduce((n, l) => n + l.lineTotal, 0));
  const savings = r2(buyable.reduce((n, l) => n + (l.oldPrice ? (l.oldPrice - l.price) * l.qty : 0), 0));
  const shipping = buyable.length === 0 || subtotal >= settings.freeShippingMin ? 0 : settings.shippingFee;

  return {
    items: out,
    summary: {
      count: buyable.reduce((n, l) => n + l.qty, 0),
      subtotal,
      savings,
      shipping,
      total: r2(subtotal + shipping),
      freeShippingMin: settings.freeShippingMin,
      amountForFreeShipping: buyable.length > 0 && shipping > 0 ? r2(settings.freeShippingMin - subtotal) : 0,
    },
    canCheckout: out.length > 0 && out.every((l) => l.available),
  };
}