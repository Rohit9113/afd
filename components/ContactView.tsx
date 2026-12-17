"use client";

/**
 * FILE PATH: components/ContactView.tsx
 * Isko use karta hai: app/contact/page.tsx
 * Details admin panel (Contact Page) se aati hain.
 */
import { reloadContact, useContactInfo } from "@/hooks/useContactInfo";
import SectionBg from "./SectionBg";

const card = "rounded-2xl border border-green-100 bg-white/90 p-6 shadow-md";
const label = "text-[11px] font-bold uppercase tracking-wide text-green-900/60";
const action = "mt-4 inline-block rounded-full bg-green-800 px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-green-700";

export default function ContactView() {
  const { status, data } = useContactInfo();
  const callNumber = data ? data.phone.replace(/[^\d+]/g, "") : "";
  const addressLines = data ? data.address.split("\n").filter((l) => l.trim()) : [];

  return (
    <main className="relative min-h-[70vh] overflow-hidden py-10 md:py-14">
      <SectionBg />

      <div className="relative mx-auto max-w-4xl px-4">
        <h1 className="text-3xl font-bold text-green-950 md:text-4xl">Contact Us</h1>
        <span className="mt-2 block h-1 w-16 rounded-full bg-linear-to-r from-green-700 to-amber-400" />

        {status === "loading" ? (
          <div className="mt-8 grid gap-5 sm:grid-cols-2" aria-busy="true" aria-label="Loading">
            <div className="h-44 animate-pulse rounded-2xl bg-white/70" />
            <div className="h-44 animate-pulse rounded-2xl bg-white/70" />
          </div>
        ) : !data ? (
          <div role="alert" className="mx-auto mt-8 max-w-lg rounded-3xl border border-red-200 bg-white/90 p-10 text-center shadow-xl">
            <h2 className="text-xl font-bold text-green-950">We could not load this page</h2>
            <p className="mt-1 text-sm text-green-900/70">Please check your connection and try again.</p>
            <button onClick={reloadContact} className="mt-5 rounded-full bg-green-800 px-8 py-3 text-sm font-bold text-white hover:bg-green-700">
              Try again
            </button>
          </div>
        ) : (
          <>
            {data.intro && <p className="mt-3 text-sm text-green-900/70">{data.intro}</p>}

            <div className="mt-8 grid gap-5 sm:grid-cols-2">
              <section className={card}>
                <p className={label}>Email</p>
                <p className="mt-1 break-all text-lg font-bold text-green-950">{data.email}</p>
                <p className="mt-1 text-sm text-green-900/70">We usually reply within a day.</p>
                <a href={`mailto:${data.email}`} className={action}>
                  Send an email
                </a>
              </section>

              <section className={card}>
                <p className={label}>{data.whatsapp ? "Phone / WhatsApp" : "Phone"}</p>
                <p className="mt-1 text-lg font-bold text-green-950">{data.phone}</p>
                {data.hours && <p className="mt-1 text-sm text-green-900/70">{data.hours}</p>}
                <div className="flex flex-wrap gap-2">
                  <a href={`tel:${callNumber}`} className={action}>
                    Call us
                  </a>
                  {data.whatsapp && (
                    <a href={`https://wa.me/${data.whatsapp}`} target="_blank" rel="noopener noreferrer" className={action}>
                      WhatsApp
                    </a>
                  )}
                </div>
              </section>

              {addressLines.length > 0 && (
                <section className={`${card} sm:col-span-2`}>
                  <p className={label}>Address</p>
                  <address className="mt-1 text-base font-semibold not-italic leading-relaxed text-green-950">
                    {addressLines.map((line, i) => (
                      <span key={i} className="block">
                        {line}
                      </span>
                    ))}
                  </address>
                </section>
              )}
            </div>

            <p className="mt-6 text-center text-sm text-green-900/70">
              Already ordered? Please keep your order number handy (you can find it under <span className="font-semibold">My Profile → Orders</span>).
            </p>
          </>
        )}
      </div>
    </main>
  );
}