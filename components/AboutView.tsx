"use client";

/**
 * FILE PATH: components/AboutView.tsx
 * Isko use karta hai: app/about/page.tsx
 * Content admin panel (About Page) se aata hai.
 */
import Link from "next/link";
import { reloadAbout, useAboutContent } from "@/hooks/useAboutContent";
import SectionBg from "./SectionBg";

export default function AboutView() {
  const { status, data } = useAboutContent();
  const paragraphs = data ? data.story.split(/\n\s*\n/).filter((p) => p.trim()) : [];

  return (
    <main className="relative min-h-[70vh] overflow-hidden py-10 md:py-14">
      <SectionBg />

      <div className="relative mx-auto max-w-4xl px-4">
        {status === "loading" ? (
          <div aria-busy="true" aria-label="Loading">
            <div className="h-10 w-56 animate-pulse rounded-xl bg-white/70" />
            <div className="mt-8 h-64 animate-pulse rounded-3xl bg-white/70" />
          </div>
        ) : !data ? (
          <div role="alert" className="mx-auto mt-8 max-w-lg rounded-3xl border border-red-200 bg-white/90 p-10 text-center shadow-xl">
            <h1 className="text-xl font-bold text-green-950">We could not load this page</h1>
            <p className="mt-1 text-sm text-green-900/70">Please check your connection and try again.</p>
            <button onClick={reloadAbout} className="mt-5 rounded-full bg-green-800 px-8 py-3 text-sm font-bold text-white hover:bg-green-700">
              Try again
            </button>
          </div>
        ) : (
          <>
            <h1 className="text-3xl font-bold text-green-950 md:text-4xl">{data.title}</h1>
            <span className="mt-2 block h-1 w-16 rounded-full bg-linear-to-r from-green-700 to-amber-400" />

            <div className="mt-8 space-y-4 rounded-3xl border border-white bg-white/90 p-6 text-base leading-relaxed text-green-950/90 shadow-xl backdrop-blur-sm md:p-10">
              {paragraphs.map((p, i) => (
                <p key={i} className="whitespace-pre-line">
                  {p}
                </p>
              ))}
            </div>

            {data.values.length > 0 && (
              <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {data.values.map((v, i) => (
                  <li key={i} className="rounded-2xl border border-green-100 bg-white/90 p-6 text-center shadow-md">
                    {v.emoji && <span className="text-4xl">{v.emoji}</span>}
                    <h2 className="mt-3 text-base font-bold text-green-950">{v.title}</h2>
                    <p className="mt-2 text-sm text-green-900/75">{v.text}</p>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-10 text-center">
              <Link href="/collections/all" className="inline-block rounded-full bg-green-800 px-8 py-3 text-sm font-bold text-white shadow-lg transition-colors hover:bg-green-700">
                SHOP OUR PRODUCTS
              </Link>
            </div>
          </>
        )}
      </div>
    </main>
  );
}