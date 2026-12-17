/**
 * FILE PATH: app/api/users/logout/route.ts
 * URL:       POST /api/users/logout
 * Auth:      header "Authorization: Bearer <token>" (required)
 *
 * Logs the customer out. The token stops working immediately, also if someone copied it.
 */
import { fail, ok, serverError } from "@/lib/http";
import { getCurrentUser } from "@/lib/session";
import User from "@/models/User";

export async function POST() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return fail("No user is logged in. Send the user token to log out.", 401, { loggedIn: false });
    }

    await User.updateOne({ _id: user._id }, { $inc: { tokenVersion: 1 } }); // old tokens stop working
    console.log(`[logout] user ${user.email} (${String(user._id)})`); // shows in the terminal

    return ok({
      loggedIn: false,
      message: "User logged out successfully",
      user: { id: String(user._id), name: user.name, email: user.email },
    });
  } catch (err) {
    return serverError(err);
  }
}