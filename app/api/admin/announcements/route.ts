/**
 * FILE PATH: app/api/admin/announcements/route.ts
 * Auth:      header "Authorization: Bearer <admin token>" (required)
 *
 * GET  /api/admin/announcements   -> all messages of the green bar (shown and hidden), in website order
 * POST /api/admin/announcements   -> add a message (it goes to the end)
 */
import { connection } from "next/server";
import { connectDB } from "@/lib/db";
import { ANNOUNCEMENT_SORT, MAX_ANNOUNCEMENTS, parseAnnouncement, serializeAnnouncement } from "@/lib/announcements";
import { fail, ok, readJson, serverError } from "@/lib/http";
import { firstProblem } from "@/lib/products";
import { getCurrentAdmin } from "@/lib/session";
import Announcement from "@/models/Announcement";

const notLoggedIn = () => fail("No admin is logged in. Please log in.", 401, { loggedIn: false });

export async function GET() {
  await connection(); // always run per request, never at build time (Next.js 16 Cache Components)
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return notLoggedIn();

    await connectDB();
    const items = await Announcement.find().sort(ANNOUNCEMENT_SORT).lean();
    return ok({
      announcements: items.map((a, i) => serializeAnnouncement(a, i + 1)),
      total: items.length,
      activeCount: items.filter((a) => a.active !== false).length,
    });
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

    const { set, fields } = parseAnnouncement(body);
    if (Object.keys(fields).length) return fail(firstProblem(fields), 400, { fields });

    await connectDB();
    if ((await Announcement.estimatedDocumentCount()) >= MAX_ANNOUNCEMENTS) {
      return fail(`You can have at most ${MAX_ANNOUNCEMENTS} messages`, 409);
    }

    const last = await Announcement.findOne().sort({ order: -1 }).select("order").lean();
    const item = await Announcement.create({
      text: set.text,
      href: set.href ?? "/",
      active: set.active ?? true, // a new message is shown unless you say otherwise
      order: (last?.order ?? 0) + 1, // goes to the end
    });
    const position = (await Announcement.countDocuments({ $or: [{ order: { $lt: item.order } }, { order: item.order, _id: { $lt: item._id } }] })) + 1;

    return ok({ message: "Message added", announcement: serializeAnnouncement(item, position) }, 201);
  } catch (err) {
    return serverError(err);
  }
}