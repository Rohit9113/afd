/**
 * FILE PATH: lib/announcements.ts
 *
 * Shared by the admin "Announcement Bar" APIs: checks a message and shapes it for the frontend.
 */
import { linkProblem } from "./categories";
import type { FieldErrors } from "./products";

export const MAX_ANNOUNCEMENTS = 20;

const text = (v: unknown) => (typeof v === "string" ? v.trim() : null);
const isEmpty = (v: unknown) => v === null || v === "";

/**
 * Checks a create / edit body. text is required. href is optional (empty = "/"), and it must be a
 * page of this site or an https link. active is optional (true / false). Anything else is ignored.
 * A field that is not sent is not in `set`, so an edit keeps its old value.
 */
export function parseAnnouncement(body: Record<string, unknown>) {
  const set: { text?: string; href?: string; active?: boolean } = {};
  const fields: FieldErrors = {};

  const message = text(body.text);
  if (message === null || message.length < 2 || message.length > 200) fields.text = "Enter the message (2 to 200 characters)";
  else set.text = message;

  if (body.href !== undefined) {
    if (isEmpty(body.href)) set.href = "/";
    else if (typeof body.href !== "string") fields.href = "Link must be text";
    else {
      const e = linkProblem(body.href.trim());
      if (e) fields.href = e;
      else set.href = body.href.trim();
    }
  }

  if (body.active !== undefined) {
    if (typeof body.active !== "boolean") fields.active = "Active must be true or false";
    else set.active = body.active;
  }

  return { set, fields };
}

type RawAnnouncement = {
  _id: unknown;
  text: string;
  href?: string | null;
  active?: boolean | null;
  order?: number | null;
  createdAt?: Date;
  updatedAt?: Date;
};

export function serializeAnnouncement(a: RawAnnouncement, position: number) {
  return {
    id: String(a._id),
    text: a.text,
    href: a.href || "/",
    active: a.active !== false, // true = shown on the website
    position, // 1 = shown first
    createdAt: a.createdAt ?? null,
    updatedAt: a.updatedAt ?? null,
  };
}

/** The order messages are shown in: by "order", and by creation time when two have the same number */
export const ANNOUNCEMENT_SORT = { order: 1, createdAt: 1, _id: 1 } as const;