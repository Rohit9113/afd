/**
 * FILE PATH: lib/settings.ts
 *
 * Store settings: defaults, checking, and one function other APIs (cart, place order) can call
 * to read the current values.
 */
import Settings from "@/models/Settings";
import type { FieldErrors } from "./products";

/** Same numbers the website cart uses today (data/cart.ts) */
export const DEFAULT_SETTINGS = { shippingFee: 49, freeShippingMin: 499 };

export type SiteSettings = { shippingFee: number; freeShippingMin: number };

/** Current settings (the defaults if an admin never saved any). Call connectDB() first. */
export async function getSettings(): Promise<SiteSettings & { updatedAt: Date | null }> {
  const doc = await Settings.findOne({ key: "site" }).lean();
  return {
    shippingFee: doc?.shippingFee ?? DEFAULT_SETTINGS.shippingFee,
    freeShippingMin: doc?.freeShippingMin ?? DEFAULT_SETTINGS.freeShippingMin,
    updatedAt: doc?.updatedAt ?? null,
  };
}

const money = (v: unknown, max: number): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max && Math.round(v * 100) === v * 100 ? v : null;

/**
 * Checks an edit body. Send shippingFee, freeShippingMin or both. A number that is not sent keeps
 * its old value. Anything else in the body is an error.
 */
export function parseSettings(body: Record<string, unknown>) {
  const set: Partial<SiteSettings> = {};
  const fields: FieldErrors = {};

  const unknown = Object.keys(body).filter((k) => k !== "shippingFee" && k !== "freeShippingMin");
  if (unknown.length) fields[unknown[0]] = "Unknown setting";

  if (body.shippingFee !== undefined) {
    const v = money(body.shippingFee, 10000);
    if (v === null) fields.shippingFee = "Shipping fee must be a number from 0 to 10000 (up to 2 decimals)";
    else set.shippingFee = v;
  }
  if (body.freeShippingMin !== undefined) {
    const v = money(body.freeShippingMin, 1000000);
    if (v === null) fields.freeShippingMin = "Free shipping limit must be a number from 0 to 1000000 (up to 2 decimals)";
    else set.freeShippingMin = v;
  }
  if (!unknown.length && Object.keys(set).length === 0 && Object.keys(fields).length === 0) {
    fields.shippingFee = "Send shippingFee and/or freeShippingMin";
  }
  return { set, fields };
}