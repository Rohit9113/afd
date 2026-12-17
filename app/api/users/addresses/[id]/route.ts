/**
 * FILE PATH: app/api/users/addresses/[id]/route.ts
 * Auth:      header "Authorization: Bearer <customer token>" (required)
 *
 * PUT    /api/users/addresses/:id  -> edit my address (same body as saving; isDefault true makes it the default)
 * DELETE /api/users/addresses/:id  -> delete my address (if it was the default, the newest one takes over)
 *
 * An address of another customer answers 404, exactly like an address that does not exist.
 */
import { connectDB } from "@/lib/db";
import { ADDRESS_SORT, makeDefault, parseAddress, serializeAddress } from "@/lib/addresses";
import { fail, ok, readJson, serverError } from "@/lib/http";
import { firstProblem } from "@/lib/products";
import { getCurrentUser } from "@/lib/session";
import { isObjectId } from "@/lib/validate";
import Address from "@/models/Address";

type Ctx = { params: Promise<{ id: string }> };

const notLoggedIn = () => fail("No user is logged in. Please log in.", 401, { loggedIn: false });
const notFound = () => fail("Address not found", 404);

export async function PUT(request: Request, { params }: Ctx) {
  try {
    const user = await getCurrentUser();
    if (!user) return notLoggedIn();

    const { id } = await params;
    if (!isObjectId(id)) return notFound();

    const body = await readJson(request);
    if (!body) return fail("Invalid request");

    const { set, isDefault, fields } = parseAddress(body);
    if (Object.keys(fields).length) return fail(firstProblem(fields), 400, { fields });

    await connectDB();
    // The filter has the owner in it: someone else's address can never be changed
    const updated = await Address.findOneAndUpdate({ _id: id, user: user._id }, { $set: set }, { new: true }).lean();
    if (!updated) return notFound();

    if (isDefault === true) await makeDefault(user._id, updated._id);

    const saved = await Address.findById(updated._id).lean();
    return ok({ message: "Address updated", address: serializeAddress(saved ?? updated) });
  } catch (err) {
    return serverError(err);
  }
}

export async function DELETE(_request: Request, { params }: Ctx) {
  try {
    const user = await getCurrentUser();
    if (!user) return notLoggedIn();

    const { id } = await params;
    if (!isObjectId(id)) return notFound();

    await connectDB();
    const gone = await Address.findOneAndDelete({ _id: id, user: user._id });
    if (!gone) return notFound();

    // The default was deleted: the newest remaining address becomes the default
    if (gone.isDefault) {
      const next = await Address.findOne({ user: user._id }).sort(ADDRESS_SORT).select("_id").lean();
      if (next) await makeDefault(user._id, next._id);
    }
    return ok({ message: "Address deleted", id });
  } catch (err) {
    return serverError(err);
  }
}