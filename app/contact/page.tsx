// FILE PATH: app/contact/page.tsx
// URL: /contact  (Header mein "Contact Us"). Details admin panel se aati hain (ContactView).
import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ContactView from "@/components/ContactView";
import { BRAND } from "@/data/brand";

export const metadata: Metadata = {
  title: `Contact Us | ${BRAND.name}`,
  description: `Questions about an order or a product? Reach ${BRAND.name}.`,
};

export default function ContactPage() {
  return (
    <>
      <Header />
      <ContactView />
      <Footer />
    </>
  );
}