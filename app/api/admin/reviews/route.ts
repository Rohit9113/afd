/**
 * FILE PATH: app/api/admin/reviews/route.ts
 * Auth:      header "Authorization: Bearer <admin token>" (required)
 *
 * GET  /api/admin/reviews   -> all "Loved By Our Customers" reviews, in the order shown on the website
 * POST /api/admin/reviews   -> add a review (it goes to the end)
 */
import { connection } from "next/server";
import { connectDB } from "@/lib/db";
import { fail, ok, readJson, serverError } from "@/lib/http";
import { firstProblem } from "@/lib/products";
import { MAX_REVIEWS, REVIEW_SORT, parseReview, serializeReview } from "@/lib/reviews";
import { getCurrentAdmin } from "@/lib/session";
import Review from "@/models/Review";

const notLoggedIn = () => fail("No admin is logged in. Please log in.", 401, { loggedIn: false });

export async function GET() {
  await connection(); // always run per request, never at build time (Next.js 16 Cache Components)
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return notLoggedIn();

    await connectDB();
    const reviews = await Review.find().sort(REVIEW_SORT).lean();
    return ok({ reviews: reviews.map((r, i) => serializeReview(r, i + 1)), total: reviews.length });
  } catch (err) {
    return serverError(err);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return notLoggedIn();

    const body = await readJson(request);
    if (!body) return fail("Invalid request");

    const { set, fields } = parseReview(body);
    if (Object.keys(fields).length) return fail(firstProblem(fields), 400, { fields });

    await connectDB();
    if ((await Review.estimatedDocumentCount()) >= MAX_REVIEWS) return fail(`You can have at most ${MAX_REVIEWS} reviews`, 409);

    const last = await Review.findOne().sort({ order: -1 }).select("order").lean();
    const review = await Review.create({ ...set, order: (last?.order ?? 0) + 1 }); // goes to the end
    const position = (await Review.countDocuments({ $or: [{ order: { $lt: review.order } }, { order: review.order, _id: { $lt: review._id } }] })) + 1;

    return ok({ message: "Review added", review: serializeReview(review, position) }, 201);
  } catch (err) {
    return serverError(err);
  }
}