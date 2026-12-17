// FILE PATH: app/search/page.tsx
// URL: /search?q=ghee
import { Suspense } from "react";
import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SearchView from "@/components/SearchView";

export const metadata: Metadata = { title: "Search | YourBrand" };

export default function SearchPage() {
  return (
    <>
      <Header />
      {/* useSearchParams ke liye Suspense zaroori hai */}
      <Suspense
        fallback={
          <main className="flex min-h-[70vh] items-center justify-center">
            <span className="h-8 w-8 animate-spin rounded-full border-4 border-green-200 border-t-green-700" />
          </main>
        }
      >
        <SearchView />
      </Suspense>
      <Footer />
    </>
  );
}