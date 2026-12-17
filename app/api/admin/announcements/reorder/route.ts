/**
 * FILE PATH: app/api/admin/announcements/reorder/route.ts
 * Auth:      header "Authorization: Bearer <admin token>" (required)
 *
 * PUT /api/admin/announcements/reorder   body: { "ids": ["<id of message 1>", "<id of message 2>", ...] }
 *   Saves the order. "ids" must list EVERY message exactly once, in the new order.
 */
import { connectDB } from "@/lib/db";
import { ANNOUNCEMENT_SORT, serializeAnnouncement } from "@/lib/announcements";
import { fail, ok, readJson, serverError } from "@/lib/http";
import { getCurrentAdmin } from "@/lib/session";
import { isObjectId } from "@/lib/validate";
import Announcement from "@/models/Announcement";

export async function PUT(request: Request) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return fail("No admin is logged in. Please log in.", 401, { loggedIn: false });

    const body = await readJson(request);
    if (!body) return fail("Invalid request");
    const keys = Object.keys(body);
    const ids = body.ids;
    if (keys.length !== 1 || !Array.isArray(ids) || ids.length < 1 || ids.length > 200 || !ids.every(isObjectId)) {
      return fail("Send only { \"ids\": [ ...every message id, in the new order ] }", 400, { fields: { ids: "List of message ids" } });
    }
    const wanted = (ids as string[]).map((s) => s.toLowerCase());
    if (new Set(wanted).size !== wanted.length) return fail("A message id is listed twice", 400, { fields: { ids: "No repeats" } });

    await connectDB();
    const existing = await Announcement.find().select("_id").lean();
    const have = new Set(existing.map((a) => String(a._id)));
    if (have.size !== wanted.length || !wanted.every((i) => have.has(i))) {
      // A message was added or deleted meanwhile (or an id is wrong): the frontend must reload the list
      return fail("The list of messages has changed. Reload the page and try again.", 409);
    }

    await Announcement.bulkWrite(wanted.map((id, i) => ({ updateOne: { filter: { _id: id }, update: { $set: { order: i + 1 } } } })));

    const items = await Announcement.find().sort(ANNOUNCEMENT_SORT).lean();
    return ok({ message: "Order saved", announcements: items.map((a, i) => serializeAnnouncement(a, i + 1)) });
  } catch (err) {
    return serverError(err);
  }
}