/**
 * FILE PATH: lib/pages.ts
 *
 * About page ka content: defaults, checking, aur ek function jo current content deta hai.
 */
import SitePage from "@/models/SitePage";
import type { FieldErrors } from "./products";

export type AboutValue = { emoji: string; title: string; text: string };
export type AboutContent = { title: string; story: string; values: AboutValue[] };

export const ABOUT_LIMITS = { title: 80, story: 4000, values: 6, emoji: 8, valueTitle: 60, valueText: 300 };

/** Jab tak admin ne kuch save nahi kiya, website par ye dikhta hai */
export const DEFAULT_ABOUT: AboutContent = {
  title: "Our Story",
  story: [
    "We began with a simple belief: the food we eat should be pure, traditional and trustworthy. We bring the wisdom and flavors of Old Bharat to today's tables.",
    "We work with farmers and makers who share that belief, and we make our products in small batches so that quality never gets lost. What reaches your home is what we would serve at our own table.",
    "Thank you for being part of our journey. We are only getting started.",
  ].join("\n\n"),
  values: [
    { emoji: "🌾", title: "Pure by nature", text: "We choose simple, honest ingredients and keep them as close to nature as we can." },
    { emoji: "🏺", title: "Traditional methods", text: "Time-tested ways of making food, the way our grandparents did it." },
    { emoji: "🤝", title: "Made with care", text: "From the farm to your kitchen, every step is handled with care and checked for quality." },
  ],
};

/** Current About content (default agar admin ne kabhi save nahi kiya). connectDB() pehle bulao. */
export async function getAbout(): Promise<AboutContent & { updatedAt: Date | null }> {
  const doc = await SitePage.findOne({ key: "about" }).lean();
  if (!doc) return { ...DEFAULT_ABOUT, updatedAt: null };
  return {
    title: doc.title,
    story: doc.story ?? "",
    values: (doc.values ?? []).map((v) => ({ emoji: v.emoji ?? "", title: v.title, text: v.text })),
    updatedAt: doc.updatedAt ?? null,
  };
}

const text = (v: unknown) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim() : null);

/** Body check: title, story aur values teeno bhejne hain. Galat field ka naam `values.0.title` jaisa aata hai. */
export function parseAbout(body: Record<string, unknown>) {
  const fields: FieldErrors = {};
  const L = ABOUT_LIMITS;

  const unknown = Object.keys(body).filter((k) => !["title", "story", "values"].includes(k));
  if (unknown.length) fields[unknown[0]] = "Unknown field";

  const title = text(body.title);
  if (title === null || title.length < 1 || title.length > L.title) fields.title = `Heading must be 1 to ${L.title} characters`;

  const story = text(body.story);
  if (story === null || story.length < 1 || story.length > L.story) fields.story = `Story must be 1 to ${L.story} characters`;

  const values: AboutValue[] = [];
  if (!Array.isArray(body.values) || body.values.length > L.values) {
    fields.values = `Send a list of up to ${L.values} cards`;
  } else {
    body.values.forEach((raw: unknown, i) => {
      const v = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
      const emoji = v.emoji === undefined ? "" : text(v.emoji);
      const vt = text(v.title);
      const tx = text(v.text);
      if (emoji === null || emoji.length > L.emoji) fields[`values.${i}.emoji`] = `Emoji can be at most ${L.emoji} characters`;
      if (vt === null || vt.length < 1 || vt.length > L.valueTitle) fields[`values.${i}.title`] = `Title must be 1 to ${L.valueTitle} characters`;
      if (tx === null || tx.length < 1 || tx.length > L.valueText) fields[`values.${i}.text`] = `Text must be 1 to ${L.valueText} characters`;
      values.push({ emoji: emoji ?? "", title: vt ?? "", text: tx ?? "" });
    });
  }

  return { value: { title: title ?? "", story: story ?? "", values }, fields };
}