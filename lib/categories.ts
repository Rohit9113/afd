/**
 * FILE PATH: lib/categories.ts
 *
 * Shared by the admin product-type APIs: checks the data a type is saved with, and turns a
 * database type into the JSON the frontend gets.
 */
import { imageProblem, type FieldErrors } from "./products";

/** "Pure Cow Ghee!" -> "pure-cow-ghee" (same rule as the admin panel) */
export const slugify = (s: string) =>
  s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** A link is a path on this site ("/collections/ghee") or an https link. */
export function linkProblem(value: string): string | null {
  if (value.length > 200) return "Link is too long";
  if (/^\/(?!\/)[^\s\\]*$/.test(value)) return null;
  try {
    if (new URL(value).protocol === "https:" && !/\s/.test(value)) return null;
  } catch {
    /* not a link */
  }
  return "Link must be a path starting with / or an https link";
}

const text = (v: unknown) => (typeof v === "string" ? v.trim() : null);
const isEmpty = (v: unknown) => v === null || v === "";

export type ParsedCategory = {
  set: Record<string, unknown>; // fields to save
  unset: string[]; // optional fields to clear
  autoHref: boolean; // the link was left empty: build it from the name
  fields: FieldErrors; // problems, by field
};

/**
 * Checks a create / edit body. name and emoji are required. image and href are optional:
 * send null or "" to clear the image, or to build the link from the name again.
 * Anything else in the body is ignored.
 */
export function parseCategory(body: Record<string, unknown>): ParsedCategory {
  const set: Record<string, unknown> = {};
  const unset: string[] = [];
  const fields: FieldErrors = {};
  let autoHref = false;

  const name = text(body.name);
  if (name === null || name.length < 2 || name.length > 60) fields.name = "Enter the name (2 to 60 characters)";
  else if (slugify(name) === "") fields.name = "Name must contain letters or numbers";
  else {
    set.name = name;
    set.slug = slugify(name);
  }

  const emoji = text(body.emoji);
  if (emoji === null || emoji.length < 1 || emoji.length > 16) fields.emoji = "Enter an emoji";
  else set.emoji = emoji;

  if (body.image !== undefined) {
    if (isEmpty(body.image)) unset.push("image");
    else if (typeof body.image !== "string") fields.image = "Image must be text";
    else {
      const e = imageProblem(body.image.trim());
      if (e) fields.image = e;
      else set.image = body.image.trim();
    }
  }

  if (body.href !== undefined) {
    if (isEmpty(body.href)) autoHref = true;
    else if (typeof body.href !== "string") fields.href = "Link must be text";
    else {
      const e = linkProblem(body.href.trim());
      if (e) fields.href = e;
      else set.href = body.href.trim();
    }
  }

  return { set, unset, autoHref, fields };
}

type RawCategory = {
  _id: unknown;
  name: string;
  slug: string;
  emoji: string;
  image?: string | null;
  href: string;
  createdAt?: Date;
  updatedAt?: Date;
};

export function serializeCategory(c: RawCategory, productCount: number) {
  return {
    id: String(c._id),
    name: c.name,
    slug: c.slug,
    emoji: c.emoji,
    image: c.image ?? "",
    href: c.href,
    productCount, // how many products use this type
    createdAt: c.createdAt ?? null,
    updatedAt: c.updatedAt ?? null,
  };
}