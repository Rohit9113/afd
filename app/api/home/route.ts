/**
 * FILE PATH: app/api/home/route.ts
 * Public: NO login needed (the home page calls this once).
 *
 * GET /api/home   -> everything the home page shows that the admin controls:
 *   announcements  the green bar at the top (only the ones switched on), in the admin's order
 *   experience     the "The Brand Experience" cards, in the admin's order
 *   reviews        the "Loved By Our Customers" reviews, in the admin's order
 * An empty announcements list means the bar should be hidden.
 */
import { connection } from "next/server";
import { connectDB } from "@/lib/db";
import { ANNOUNCEMENT_SORT } from "@/lib/announcements";
import { CARD_SORT } from "@/lib/experience";
import { ok, serverError } from "@/lib/http";
import { REVIEW_SORT } from "@/lib/reviews";
import Announcement from "@/models/Announcement";
import ExperienceCard from "@/models/ExperienceCard";
import Review from "@/models/Review";

export async function GET() {
  await connection(); // always run per request, never at build time (Next.js 16 Cache Components)
  try {
    await connectDB();
    const [announcements, cards, reviews] = await Promise.all([
      Announcement.find({ active: { $ne: false } }).sort(ANNOUNCEMENT_SORT).lean(), // hidden messages are never sent
      ExperienceCard.find().sort(CARD_SORT).lean(),
      Review.find().sort(REVIEW_SORT).lean(),
    ]);

    // Only what the page shows: no timestamps, no sort numbers
    return ok({
      announcements: announcements.map((a) => ({ id: String(a._id), text: a.text, href: a.href || "/" })),
      experience: cards.map((c) => ({ id: String(c._id), emoji: c.emoji, title: c.title, text: c.text })),
      reviews: reviews.map((r) => ({ id: String(r._id), title: r.title, text: r.text, name: r.name, product: r.product })),
    });
  } catch (err) {
    return serverError(err);
  }
}