/**
 * FILE PATH: app/api/users/addresses/route.ts
 * Auth:      header "Authorization: Bearer <customer token>" (required)
 *
 * GET  /api/users/addresses   -> my saved addresses (default one first)
 * POST /api/users/addresses   -> save a new address
 *   body: { fullName, phone, line1, city, state, pincode, line2?, label?, isDefault? }
 *   The first address a customer saves becomes the default automatically.
 */
import { connection } from "next/server";
import { connectDB } from "@/lib/db";
import { ADDRESS_SORT, MAX_ADDRESSES, makeDefault, parseAddress, serializeAddress } from "@/lib/addresses";
import { fail, ok, readJson, serverError } from "@/lib/http";
import { firstProblem } from "@/lib/products";
import { getCurrentUser } from "@/lib/session";
import Address from "@/models/Address";

const notLoggedIn = () => fail("No user is logged in. Please log in.", 401, { loggedIn: false });

export async function GET() {
  await connection(); // always run per request, never at build time (Next.js 16 Cache Components)
  try {
    const user = await getCurrentUser();
    if (!user) return notLoggedIn();

    await connectDB();
    const addresses = await Address.find({ user: user._id }).sort(ADDRESS_SORT).lean(); // only MY addresses
    return ok({ addresses: addresses.map(serializeAddress), total: addresses.length, max: MAX_ADDRESSES });
  } catch (err) {
    return serverError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return notLoggedIn();

    const body = await readJson(request);
    if (!body) return fail("Invalid request");

    const { set, isDefault, fields } = parseAddress(body);
    if (Object.keys(fields).length) return fail(firstProblem(fields), 400, { fields });

    await connectDB();
    const existing = await Address.countDocuments({ user: user._id });
    if (existing >= MAX_ADDRESSES) return fail(`You can save at most ${MAX_ADDRESSES} addresses. Delete one first.`, 409);

    // Saved as a normal address first; then made the default if it is the first one or was asked for
    const created = await Address.create({ ...set, user: user._id, isDefault: false });

    // Two saves at the same moment could both pass the check above: keep the limit exact.
    // Only the saves that came first (by id) are kept; the extra ones remove themselves.
    if ((await Address.countDocuments({ user: user._id, _id: { $lte: created._id } })) > MAX_ADDRESSES) {
      await Address.deleteOne({ _id: created._id });
      return fail(`You can save at most ${MAX_ADDRESSES} addresses. Delete one first.`, 409);
    }

    if (existing === 0 || isDefault === true) await makeDefault(user._id, created._id);

    const saved = await Address.findById(created._id).lean();
    return ok({ message: "Address saved", address: serializeAddress(saved ?? created) }, 201);
  } catch (err) {
    return serverError(err);
  }
}