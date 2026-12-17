// FILE PATH: app/about/page.tsx
// URL: /about  (Header mein "Our Story"). Content admin panel se aata hai (AboutView).
import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import AboutView from "@/components/AboutView";
import { BRAND } from "@/data/brand";

export const metadata: Metadata = {
  title: `Our Story | ${BRAND.name}`,
  description: BRAND.tagline,
};

export default function AboutPage() {
  return (
    <>
      <Header />
      <AboutView />
      <Footer />
    </>
  );
}