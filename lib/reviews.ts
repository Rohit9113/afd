/**
 * FILE PATH: lib/reviews.ts
 *
 * Shared by the admin "Customer Reviews" APIs: checks a review's data and shapes it for the frontend.
 */
import type { FieldErrors } from "./products";

export const MAX_REVIEWS = 100;

const text = (v: unknown) => (typeof v === "string" ? v.trim() : null);

/** Checks a create / edit body. All four fields are required. Anything else is ignored. */
export function parseReview(body: Record<string, unknown>) {
  const set: { title?: string; text?: string; name?: string; product?: string } = {};
  const fields: FieldErrors = {};

  const title = text(body.title);
  if (title === null || title.length < 2 || title.length > 120) fields.title = "Enter the headline (2 to 120 characters)";
  else set.title = title;

  const review = text(body.text);
  if (review === null || review.length < 2 || review.length > 1000) fields.text = "Enter the review (2 to 1000 characters)";
  else set.text = review;

  const name = text(body.name);
  if (name === null || name.length < 1 || name.length > 60) fields.name = "Enter the customer name (up to 60 characters)";
  else set.name = name;

  const product = text(body.product);
  if (product === null || product.length < 1 || product.length > 120) fields.product = "Enter the product bought (up to 120 characters)";
  else set.product = product;

  return { set, fields };
}

type RawReview = {
  _id: unknown;
  title: string;
  text: string;
  name: string;
  product: string;
  order?: number | null;
  createdAt?: Date;
  updatedAt?: Date;
};

export function serializeReview(r: RawReview, position: number) {
  return {
    id: String(r._id),
    title: r.title,
    text: r.text,
    name: r.name,
    product: r.product,
    position, // 1 = shown first on the website
    createdAt: r.createdAt ?? null,
    updatedAt: r.updatedAt ?? null,
  };
}

/** The order reviews are shown in: by "order", and by creation time when two have the same number */
export const REVIEW_SORT = { order: 1, createdAt: 1, _id: 1 } as const;