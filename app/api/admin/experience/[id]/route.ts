/**
 * FILE PATH: app/api/admin/experience/[id]/route.ts
 * Auth:      header "Authorization: Bearer <admin token>" (required)
 *
 * PUT    /api/admin/experience/:id  -> edit a card (emoji, title and text are required)
 * DELETE /api/admin/experience/:id  -> delete a card
 */
import { connectDB } from "@/lib/db";
import { CARD_SORT, parseExperience, serializeExperience } from "@/lib/experience";
import { fail, ok, readJson, serverError } from "@/lib/http";
import { firstProblem } from "@/lib/products";
import { getCurrentAdmin } from "@/lib/session";
import { isObjectId } from "@/lib/validate";
import ExperienceCard from "@/models/ExperienceCard";

type Ctx = { params: Promise<{ id: string }> };

const notLoggedIn = () => fail("No admin is logged in. Please log in.", 401, { loggedIn: false });
const notFound = () => fail("Card not found", 404);

export async function PUT(request: Request, { params }: Ctx) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return notLoggedIn();

    const { id } = await params;
    if (!isObjectId(id)) return notFound();

    const body = await readJson(request);
    if (!body) return fail("Invalid request");

    const { set, fields } = parseExperience(body);
    if (Object.keys(fields).length) return fail(firstProblem(fields), 400, { fields });

    await connectDB();
    const card = await ExperienceCard.findByIdAndUpdate(id, { $set: set }, { new: true }).lean();
    if (!card) return notFound();

    const all = await ExperienceCard.find().sort(CARD_SORT).select("_id").lean();
    const position = all.findIndex((c) => String(c._id) === id) + 1;
    return ok({ message: "Card updated", card: serializeExperience(card, position) });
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
    const gone = await ExperienceCard.findByIdAndDelete(id).select("title");
    if (!gone) return notFound();
    return ok({ message: "Card deleted", id, title: gone.title });
  } catch (err) {
    return serverError(err);
  }
}