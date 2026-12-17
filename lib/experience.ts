/**
 * FILE PATH: lib/experience.ts
 *
 * Shared by the admin "Brand Experience" APIs: checks a card's data and shapes it for the frontend.
 */
import type { FieldErrors } from "./products";

export const MAX_CARDS = 50;

const text = (v: unknown) => (typeof v === "string" ? v.trim() : null);

/** Checks a create / edit body. emoji, title and text are all required. Anything else is ignored. */
export function parseExperience(body: Record<string, unknown>) {
  const set: { emoji?: string; title?: string; text?: string } = {};
  const fields: FieldErrors = {};

  const emoji = text(body.emoji);
  if (emoji === null || emoji.length < 1 || emoji.length > 16) fields.emoji = "Enter an emoji";
  else set.emoji = emoji;

  const title = text(body.title);
  if (title === null || title.length < 2 || title.length > 80) fields.title = "Enter the title (2 to 80 characters)";
  else set.title = title;

  const desc = text(body.text);
  if (desc === null || desc.length < 2 || desc.length > 400) fields.text = "Enter the description (2 to 400 characters)";
  else set.text = desc;

  return { set, fields };
}

type RawCard = { _id: unknown; emoji: string; title: string; text: string; order?: number | null; createdAt?: Date; updatedAt?: Date };

export function serializeExperience(c: RawCard, position: number) {
  return {
    id: String(c._id),
    emoji: c.emoji,
    title: c.title,
    text: c.text,
    position, // 1 = shown first on the website
    createdAt: c.createdAt ?? null,
    updatedAt: c.updatedAt ?? null,
  };
}

/** The order cards are shown in: by "order", and by creation time when two have the same number */
export const CARD_SORT = { order: 1, createdAt: 1, _id: 1 } as const;