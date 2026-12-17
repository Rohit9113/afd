/**
 * FILE PATH: app/admin/login/page.tsx
 * URL:       http://localhost:3000/admin/login
 *
 * Ye server component hai: sirf metadata deta hai aur form dikhata hai.
 * Form ka asli code components/admin/AdminLoginForm.tsx me hai.
 */
import type { Metadata } from "next";
import AdminLoginForm from "@/components/admin/AdminLoginForm";

export const metadata: Metadata = {
  title: "Admin Login | YourBrand",
  // Admin page Google me nahi dikhna chahiye
  robots: { index: false, follow: false },
};

export default function AdminLoginPage() {
  return <AdminLoginForm />;
}
