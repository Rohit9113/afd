/**
 * FILE PATH: app/admin/(panel)/layout.tsx
 *
 * (panel) ek "route group" hai: URL me ye naam nahi aata.
 * Matlab /admin/dashboard, /admin/products... sab is layout (sidebar + topbar) ke andar khulte hain,
 * lekin /admin/login is layout ke bahar rehta hai (usme sidebar nahi chahiye).
 */
import type { Metadata } from "next";
import AdminShell from "@/components/admin/AdminShell";

export const metadata: Metadata = {
  title: "Admin Panel | YourBrand",
  robots: { index: false, follow: false },
};

export default function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
