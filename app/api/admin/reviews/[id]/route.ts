/**
 * FILE PATH: app/api/admin/reviews/[id]/route.ts
 * Auth:      header "Authorization: Bearer <admin token>" (required)
 *
 * PUT    /api/admin/reviews/:id  -> edit a review (title, text, name and product are required)
 * DELETE /api/admin/reviews/:id  -> delete a review
 */
import { connectDB } from "@/lib/db";
import { fail, ok, readJson, serverError } from "@/lib/http";
import { firstProblem } from "@/lib/products";
import { REVIEW_SORT, parseReview, serializeReview } from "@/lib/reviews";
import { getCurrentAdmin } from "@/lib/session";
import { isObjectId } from "@/lib/validate";
import Review from "@/models/Review";

type Ctx = { params: Promise<{ id: string }> };

const notLoggedIn = () => fail("No admin is logged in. Please log in.", 401, { loggedIn: false });
const notFound = () => fail("Review not found", 404);

export async function PUT(request: Request, { params }: Ctx) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return notLoggedIn();

    const { id } = await params;
    if (!isObjectId(id)) return notFound();

    const body = await readJson(request);
    if (!body) return fail("Invalid request");

    const { set, fields } = parseReview(body);
    if (Object.keys(fields).length) return fail(firstProblem(fields), 400, { fields });

    await connectDB();
    const review = await Review.findByIdAndUpdate(id, { $set: set }, { new: true }).lean();
    if (!review) return notFound();

    const all = await Review.find().sort(REVIEW_SORT).select("_id").lean();
    const position = all.findIndex((r) => String(r._id) === id) + 1;
    return ok({ message: "Review updated", review: serializeReview(review, position) });
  } catch (err) {
    return serverError(err);
  }
}

export async function DELETE(_request: Request, { params }: Ctx) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return notLoggedIn();

    const { id } = await params;
    if (!isObjectId(id)) return notFound();

    await connectDB();
    const gone = await Review.findByIdAndDelete(id).select("title");
    if (!gone) return notFound();
    return ok({ message: "Review deleted", id, title: gone.title });
  } catch (err) {
    return serverError(err);
  }
}