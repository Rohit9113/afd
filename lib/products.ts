/**
 * FILE PATH: lib/products.ts
 *
 * Shared by the admin product APIs: checks the data a product is saved with, and turns a
 * database product into the JSON the frontend gets.
 * The admin form checks these too (nicer messages), but the server always checks again.
 */
import { COLOR_VALUES } from "./constants";
import { isObjectId } from "./validate";
import Category from "@/models/Category";

export type FieldErrors = Record<string, string>;

export const MAX_PRICE = 10_000_000;
export const MAX_STOCK = 1_000_000;

const twoDecimals = (n: number) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6;

export function priceProblem(value: unknown, label: string): string | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return `Enter ${label} as a number`;
  if (value <= 0) return `${label[0].toUpperCase()}${label.slice(1)} must be above 0`;
  if (value > MAX_PRICE) return `${label[0].toUpperCase()}${label.slice(1)} is too high`;
  if (!twoDecimals(value)) return `${label[0].toUpperCase()}${label.slice(1)} can have at most 2 decimal places`;
  return null;
}

export function stockProblem(value: unknown): string | null {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > MAX_STOCK) {
    return `Stock must be a whole number from 0 to ${MAX_STOCK}`;
  }
  return null;
}

/** A photo is either a path on this site ("/images/ghee.png") or an https link. Never raw image data. */
export function imageProblem(value: string): string | null {
  if (value.length > 500) return "Image link is too long";
  if (value.startsWith("data:")) return "Upload the photo first and use the link you get back";
  if (/^\/(?!\/)[^\s\\]*$/.test(value)) return null;
  try {
    if (new URL(value).protocol === "https:" && !/\s/.test(value)) return null;
  } catch {
    /* not a link */
  }
  return "Image must be a path starting with / or an https link";
}

const text = (v: unknown) => (typeof v === "string" ? v.trim() : null);
const isEmpty = (v: unknown) => v === null || v === "";

export type ParsedProduct = {
  set: Record<string, unknown>; // fields to save
  unset: string[]; // optional fields to clear
  fields: FieldErrors; // problems, by field
};

/**
 * Checks a create / full-edit body. name, size, price, stock and emoji are required.
 * The optional fields (oldPrice, category, badge, rating, color, image, active) are changed only
 * when they are sent. Send null or "" to clear oldPrice, badge, image or category.
 * Anything else in the body is ignored, so nobody can write fields like _id or createdAt.
 */
export async function parseProduct(body: Record<string, unknown>): Promise<ParsedProduct> {
  const set: Record<string, unknown> = {};
  const unset: string[] = [];
  const fields: FieldErrors = {};

  const name = text(body.name);
  if (name === null || name.length < 2 || name.length > 150) fields.name = "Enter the product name (2 to 150 characters)";
  else set.name = name;

  const size = text(body.size);
  if (size === null || size.length < 1 || size.length > 40) fields.size = "Enter the size, e.g. 500g";
  else set.size = size;

  const emoji = text(body.emoji);
  if (emoji === null || emoji.length < 1 || emoji.length > 16) fields.emoji = "Enter an emoji";
  else set.emoji = emoji;

  const priceError = priceProblem(body.price, "price");
  if (priceError) fields.price = priceError;
  else set.price = body.price;

  const stockError = stockProblem(body.stock);
  if (stockError) fields.stock = stockError;
  else set.stock = body.stock;

  if (body.oldPrice !== undefined) {
    if (isEmpty(body.oldPrice)) unset.push("oldPrice");
    else {
      const e = priceProblem(body.oldPrice, "old price");
      if (e) fields.oldPrice = e;
      else if (typeof set.price === "number" && (body.oldPrice as number) <= set.price) fields.oldPrice = "Old price must be higher than the price";
      else set.oldPrice = body.oldPrice;
    }
  }

  if (body.category !== undefined) {
    if (isEmpty(body.category)) set.category = null; // Uncategorised
    else if (!isObjectId(body.category) || !(await Category.exists({ _id: body.category }))) fields.category = "Choose a valid product type";
    else set.category = body.category;
  }

  if (body.badge !== undefined) {
    if (isEmpty(body.badge)) unset.push("badge");
    else {
      const b = text(body.badge);
      if (b === null || b.length > 40) fields.badge = "Badge can be at most 40 characters";
      else if (b === "") unset.push("badge");
      else set.badge = b;
    }
  }

  if (body.rating !== undefined) {
    if (typeof body.rating !== "number" || !Number.isFinite(body.rating) || body.rating < 0 || body.rating > 5) fields.rating = "Rating must be 0 to 5";
    else set.rating = body.rating;
  }

  if (body.color !== undefined) {
    if (typeof body.color !== "string" || !(COLOR_VALUES as readonly string[]).includes(body.color)) fields.color = "Choose one of the card colours";
    else set.color = body.color;
  }

  if (body.image !== undefined) {
    if (isEmpty(body.image)) unset.push("image");
    else if (typeof body.image !== "string") fields.image = "Image must be text";
    else {
      const e = imageProblem(body.image.trim());
      if (e) fields.image = e;
      else set.image = body.image.trim();
    }
  }

  if (body.active !== undefined) {
    if (typeof body.active !== "boolean") fields.active = "Active must be true or false";
    else set.active = body.active;
  }

  return { set, unset, fields };
}

/** The first problem as a sentence (for the "error" field of the response). */
export const firstProblem = (fields: FieldErrors) => Object.values(fields)[0] ?? "Invalid request";

/* ---------- Product -> JSON ---------- */
type RawProduct = {
  _id: unknown;
  name: string;
  size: string;
  price: number;
  oldPrice?: number | null;
  stock: number;
  category?: unknown;
  badge?: string | null;
  rating?: number | null;
  emoji: string;
  color?: string | null;
  image?: string | null;
  active?: boolean | null;
  createdAt?: Date;
  updatedAt?: Date;
};

/** id -> name for the given product types, so a product can show its type name. */
export async function categoryNames(products: RawProduct[]): Promise<Map<string, string>> {
  const ids = [...new Set(products.map((p) => (p.category ? String(p.category) : "")).filter(Boolean))];
  if (ids.length === 0) return new Map();
  const found = await Category.find({ _id: { $in: ids } }).select("name").lean();
  return new Map(found.map((c) => [String(c._id), c.name]));
}

export function serializeProduct(p: RawProduct, names: Map<string, string>) {
  const category = p.category ? String(p.category) : null;
  return {
    id: String(p._id),
    name: p.name,
    size: p.size,
    price: p.price,
    oldPrice: p.oldPrice ?? null,
    stock: p.stock,
    category, // product type id, or null = Uncategorised
    categoryName: category ? (names.get(category) ?? null) : null,
    badge: p.badge ?? "",
    rating: p.rating ?? 0,
    emoji: p.emoji,
    color: p.color ?? COLOR_VALUES[0],
    image: p.image ?? "",
    active: p.active !== false,
    createdAt: p.createdAt ?? null,
    updatedAt: p.updatedAt ?? null,
  };
}