/**
 * FILE PATH: app/api/admin/announcements/[id]/route.ts
 * Auth:      header "Authorization: Bearer <admin token>" (required)
 *
 * PUT    /api/admin/announcements/:id  -> edit a message (text is required; href and active keep their
 *                                         old value when not sent). Send { "active": false } to hide it.
 * DELETE /api/admin/announcements/:id  -> delete a message
 */
import { connectDB } from "@/lib/db";
import { ANNOUNCEMENT_SORT, parseAnnouncement, serializeAnnouncement } from "@/lib/announcements";
import { fail, ok, readJson, serverError } from "@/lib/http";
import { firstProblem } from "@/lib/products";
import { getCurrentAdmin } from "@/lib/session";
import { isObjectId } from "@/lib/validate";
import Announcement from "@/models/Announcement";

type Ctx = { params: Promise<{ id: string }> };

const notLoggedIn = () => fail("No admin is logged in. Please log in.", 401, { loggedIn: false });
const notFound = () => fail("Message not found", 404);

export async function PUT(request: Request, { params }: Ctx) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return notLoggedIn();

    const { id } = await params;
    if (!isObjectId(id)) return notFound();

    const body = await readJson(request);
    if (!body) return fail("Invalid request");

    const { set, fields } = parseAnnouncement(body);
    if (Object.keys(fields).length) return fail(firstProblem(fields), 400, { fields });

    await connectDB();
    const item = await Announcement.findByIdAndUpdate(id, { $set: set }, { new: true }).lean();
    if (!item) return notFound();

    const all = await Announcement.find().sort(ANNOUNCEMENT_SORT).select("_id").lean();
    const position = all.findIndex((a) => String(a._id) === id) + 1;
    return ok({ message: "Message updated", announcement: serializeAnnouncement(item, position) });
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
    const gone = await Announcement.findByIdAndDelete(id).select("text");
    if (!gone) return notFound();
    return ok({ message: "Message deleted", id, text: gone.text });
  } catch (err) {
    return serverError(err);
  }
}