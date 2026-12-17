/**
 * FILE PATH: app/api/admin/reviews/reorder/route.ts
 * Auth:      header "Authorization: Bearer <admin token>" (required)
 *
 * PUT /api/admin/reviews/reorder   body: { "ids": ["<id of review 1>", "<id of review 2>", ...] }
 *   Saves the order shown on the website. "ids" must list EVERY review exactly once, in the new order.
 */
import { connectDB } from "@/lib/db";
import { fail, ok, readJson, serverError } from "@/lib/http";
import { REVIEW_SORT, serializeReview } from "@/lib/reviews";
import { getCurrentAdmin } from "@/lib/session";
import { isObjectId } from "@/lib/validate";
import Review from "@/models/Review";

export async function PUT(request: Request) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return fail("No admin is logged in. Please log in.", 401, { loggedIn: false });

    const body = await readJson(request);
    if (!body) return fail("Invalid request");
    const keys = Object.keys(body);
    const ids = body.ids;
    if (keys.length !== 1 || !Array.isArray(ids) || ids.length < 1 || ids.length > 500 || !ids.every(isObjectId)) {
      return fail("Send only { \"ids\": [ ...every review id, in the new order ] }", 400, { fields: { ids: "List of review ids" } });
    }
    const wanted = (ids as string[]).map((s) => s.toLowerCase());
    if (new Set(wanted).size !== wanted.length) return fail("A review id is listed twice", 400, { fields: { ids: "No repeats" } });

    await connectDB();
    const existing = await Review.find().select("_id").lean();
    const have = new Set(existing.map((r) => String(r._id)));
    if (have.size !== wanted.length || !wanted.every((i) => have.has(i))) {
      // A review was added or deleted meanwhile (or an id is wrong): the frontend must reload the list
      return fail("The list of reviews has changed. Reload the page and try again.", 409);
    }

    await Review.bulkWrite(wanted.map((id, i) => ({ updateOne: { filter: { _id: id }, update: { $set: { order: i + 1 } } } })));

    const reviews = await Review.find().sort(REVIEW_SORT).lean();
    return ok({ message: "Order saved", reviews: reviews.map((r, i) => serializeReview(r, i + 1)) });
  } catch (err) {
    return serverError(err);
  }
}