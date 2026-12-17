import type { Metadata } from "next";
import ResetPasswordForm from "@/components/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Set a new password | YourBrand",
  description: "Choose a new password for your account.",
};

export default function ResetPasswordPage() {
  return <ResetPasswordForm />;
}