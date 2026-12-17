/**
 * FILE PATH: app/collections/[slug]/page.tsx
 * URL:       /collections/all        -> Shop (saare products)
 *            /collections/ghee       -> sirf us product type ke products
 *            /collections/<kuch bhi> -> product type ke link se match hota hai (admin se banta hai)
 */
import { Suspense } from "react";
import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CollectionView from "@/components/CollectionView";

export const metadata: Metadata = {
  title: "Shop | YourBrand",
  description: "Pure, traditional foods delivered across India.",
};

// "all" pehle se banta hai; baaki slugs (admin ke naye types) request par chalte hain
export function generateStaticParams() {
  return [{ slug: "all" }];
}

async function Content({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <CollectionView slug={slug} />;
}

export default function CollectionPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <>
      <Header />
      <Suspense
        fallback={
          <main className="flex min-h-[70vh] items-center justify-center">
            <span className="h-8 w-8 animate-spin rounded-full border-4 border-green-200 border-t-green-700" />
          </main>
        }
      >
        <Content params={params} />
      </Suspense>
      <Footer />
    </>
  );
}
