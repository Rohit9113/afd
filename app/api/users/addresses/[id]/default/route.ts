/**
 * FILE PATH: app/api/users/addresses/[id]/default/route.ts
 * Auth:      header "Authorization: Bearer <customer token>" (required)
 *
 * PATCH /api/users/addresses/:id/default   (no body)  -> make this address my default
 */
import { connectDB } from "@/lib/db";
import { ADDRESS_SORT, makeDefault, serializeAddress } from "@/lib/addresses";
import { fail, ok, serverError } from "@/lib/http";
import { getCurrentUser } from "@/lib/session";
import { isObjectId } from "@/lib/validate";
import Address from "@/models/Address";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(_request: Request, { params }: Ctx) {
  try {
    const user = await getCurrentUser();
    if (!user) return fail("No user is logged in. Please log in.", 401, { loggedIn: false });

    const { id } = await params;
    if (!isObjectId(id)) return fail("Address not found", 404);

    await connectDB();
    if (!(await Address.exists({ _id: id, user: user._id }))) return fail("Address not found", 404);
    if (!(await makeDefault(user._id, id))) return fail("Could not change the default address. Please try again.", 409);

    const all = await Address.find({ user: user._id }).sort(ADDRESS_SORT).lean();
    return ok({ message: "Default address changed", addresses: all.map(serializeAddress) });
  } catch (err) {
    return serverError(err);
  }
}