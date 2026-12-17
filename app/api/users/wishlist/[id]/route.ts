/**
 * FILE PATH: app/api/users/wishlist/[id]/route.ts
 * Auth:      header "Authorization: Bearer <customer token>" (required)
 *
 * DELETE /api/users/wishlist/:productId   -> remove a product from MY wishlist.
 *   Removing something that is not there is fine (200, removed: false), so a double tap never errors.
 */
import { connectDB } from "@/lib/db";
import { fail, ok, serverError } from "@/lib/http";
import { getCurrentUser } from "@/lib/session";
import { isObjectId } from "@/lib/validate";
import Wishlist from "@/models/Wishlist";

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, { params }: Ctx) {
  try {
    const user = await getCurrentUser();
    if (!user) return fail("No user is logged in. Please log in.", 401, { loggedIn: false });

    const { id } = await params;
    if (!isObjectId(id)) return fail("Product not found", 404);

    await connectDB();
    const res = await Wishlist.deleteOne({ user: user._id, product: id }); // the owner is part of the search
    return ok({ message: res.deletedCount ? "Removed from your wishlist" : "It was not in your wishlist", removed: res.deletedCount === 1 });
  } catch (err) {
    return serverError(err);
  }
}