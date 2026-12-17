// FILE PATH: app/wishlist/page.tsx
import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import WishlistView from "@/components/WishlistView";

export const metadata: Metadata = { title: "My Wishlist | YourBrand" };

export default function WishlistPage() {
  return (
    <>
      <Header />
      <WishlistView />
      <Footer />
    </>
  );
}