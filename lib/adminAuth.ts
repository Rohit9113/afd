/**
 * FILE PATH: lib/adminAuth.ts
 *
 * Who may do what in the admin panel.
 *   SuperAdmin - everything, and the only one who can add or remove Managers.
 *   Manager    - every other admin API (products, orders, customers...), but NOT the managers APIs.
 */
import { getCurrentAdmin } from "./session";

/** The logged-in admin: { admin, isSuperAdmin }, or null when nobody is logged in. */
export async function getAdminWithRole() {
  const admin = await getCurrentAdmin();
  if (!admin) return null;
  return { admin, isSuperAdmin: admin.role === "SuperAdmin" };
}