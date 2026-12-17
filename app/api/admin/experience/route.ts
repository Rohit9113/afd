/**
 * FILE PATH: app/api/admin/experience/route.ts
 * Auth:      header "Authorization: Bearer <admin token>" (required)
 *
 * GET  /api/admin/experience   -> all "Brand Experience" cards, in the order shown on the website
 * POST /api/admin/experience   -> add a card (it goes to the end)
 */
import { connection } from "next/server";
import { connectDB } from "@/lib/db";
import { CARD_SORT, MAX_CARDS, parseExperience, serializeExperience } from "@/lib/experience";
import { fail, ok, readJson, serverError } from "@/lib/http";
import { firstProblem } from "@/lib/products";
import { getCurrentAdmin } from "@/lib/session";
import ExperienceCard from "@/models/ExperienceCard";

const notLoggedIn = () => fail("No admin is logged in. Please log in.", 401, { loggedIn: false });

export async function GET() {
  await connection(); // always run per request, never at build time (Next.js 16 Cache Components)
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return notLoggedIn();

    await connectDB();
    const cards = await ExperienceCard.find().sort(CARD_SORT).lean();
    return ok({ cards: cards.map((c, i) => serializeExperience(c, i + 1)), total: cards.length });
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

    const { set, fields } = parseExperience(body);
    if (Object.keys(fields).length) return fail(firstProblem(fields), 400, { fields });

    await connectDB();
    const count = await ExperienceCard.estimatedDocumentCount();
    if (count >= MAX_CARDS) return fail(`You can have at most ${MAX_CARDS} cards`, 409);

    const last = await ExperienceCard.findOne().sort({ order: -1 }).select("order").lean();
    const card = await ExperienceCard.create({ ...set, order: (last?.order ?? 0) + 1 }); // goes to the end
    const position = (await ExperienceCard.countDocuments({ $or: [{ order: { $lt: card.order } }, { order: card.order, _id: { $lt: card._id } }] })) + 1;

    return ok({ message: "Card added", card: serializeExperience(card, position) }, 201);
  } catch (err) {
    return serverError(err);
  }
}