/**
 * FILE PATH: app/api/admin/experience/reorder/route.ts
 * Auth:      header "Authorization: Bearer <admin token>" (required)
 *
 * PUT /api/admin/experience/reorder   body: { "ids": ["<id of card 1>", "<id of card 2>", ...] }
 *   Saves the order shown on the website. "ids" must list EVERY card exactly once, in the new order.
 */
import { connectDB } from "@/lib/db";
import { CARD_SORT, serializeExperience } from "@/lib/experience";
import { fail, ok, readJson, serverError } from "@/lib/http";
import { getCurrentAdmin } from "@/lib/session";
import { isObjectId } from "@/lib/validate";
import ExperienceCard from "@/models/ExperienceCard";

export async function PUT(request: Request) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return fail("No admin is logged in. Please log in.", 401, { loggedIn: false });

    const body = await readJson(request);
    if (!body) return fail("Invalid request");
    const keys = Object.keys(body);
    const ids = body.ids;
    if (keys.length !== 1 || !Array.isArray(ids) || ids.length < 1 || ids.length > 200 || !ids.every(isObjectId)) {
      return fail("Send only { \"ids\": [ ...every card id, in the new order ] }", 400, { fields: { ids: "List of card ids" } });
    }
    const wanted = (ids as string[]).map((s) => s.toLowerCase());
    if (new Set(wanted).size !== wanted.length) return fail("A card id is listed twice", 400, { fields: { ids: "No repeats" } });

    await connectDB();
    const existing = await ExperienceCard.find().select("_id").lean();
    const have = new Set(existing.map((c) => String(c._id)));
    if (have.size !== wanted.length || !wanted.every((i) => have.has(i))) {
      // A card was added or deleted meanwhile (or an id is wrong): the frontend must reload the list
      return fail("The list of cards has changed. Reload the page and try again.", 409);
    }

    await ExperienceCard.bulkWrite(wanted.map((id, i) => ({ updateOne: { filter: { _id: id }, update: { $set: { order: i + 1 } } } })));

    const cards = await ExperienceCard.find().sort(CARD_SORT).lean();
    return ok({ message: "Order saved", cards: cards.map((c, i) => serializeExperience(c, i + 1)) });
  } catch (err) {
    return serverError(err);
  }
}