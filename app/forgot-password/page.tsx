import type { Metadata } from "next";
import ForgotPasswordForm from "@/components/ForgotPasswordForm";

export const metadata: Metadata = {
  title: "Forgot password | YourBrand",
  description: "Get a link by email to set a new password.",
};

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}