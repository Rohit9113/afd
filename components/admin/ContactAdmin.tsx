"use client";

/**
 * FILE PATH: components/admin/ContactAdmin.tsx
 * Page: /admin/contact
 *
 * Real API: GET / PUT /api/admin/pages/contact
 */
import { useEffect, useState } from "react";
import { adminApi } from "@/data/admin";
import { updateContactCache, type ContactData } from "@/hooks/useContactInfo";
import { PageHeader, TextField, btnGhost, btnPrimary } from "./ui";

type ContactDoc = ContactData & { updatedAt?: string | null };
type Errors = Partial<Record<keyof ContactData, string>>;

const toDraft = (c: ContactDoc): ContactData => ({
  email: c.email ?? "",
  phone: c.phone ?? "",
  whatsapp: c.whatsapp ?? "",
  address: c.address ?? "",
  hours: c.hours ?? "",
  intro: c.intro ?? "",
});
const fmtDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "";

export default function ContactAdmin() {
  const [draft, setDraft] = useState<ContactData | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loadError, setLoadError] = useState("");
  const [tick, setTick] = useState(0);

  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void adminApi<{ contact: ContactDoc }>("/api/admin/pages/contact").then((res) => {
      if (cancelled) return;
      if (res.ok) {
        setDraft(toDraft(res.data.contact));
        setUpdatedAt(res.data.contact.updatedAt ?? null);
        setLoadError("");
      } else {
        setLoadError(res.error);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [tick]);

  const setField = (k: keyof ContactData, v: string) => {
    setDraft((d) => (d ? { ...d, [k]: v } : d));
    setErrors((e) => ({ ...e, [k]: undefined }));
    setNotice("");
  };

  const handleSave = async () => {
    if (!draft || saving) return;
    setSaving(true);
    setFormError("");
    setNotice("");
    const res = await adminApi<{ contact: ContactDoc }>("/api/admin/pages/contact", { method: "PUT", body: draft });
    setSaving(false);

    if (!res.ok) {
      const fields = (res as unknown as { data?: { fields?: Errors } }).data?.fields;
      setErrors(fields ?? {});
      setFormError(res.error);
      return;
    }
    const saved = toDraft(res.data.contact);
    setDraft(saved);
    setUpdatedAt(res.data.contact.updatedAt ?? null);
    setErrors({});
    updateContactCache(saved); // customer page par turant naya content
    setNotice("Saved. Your Contact page is updated.");
  };

  const header = (
    <PageHeader
      title="Contact Page"
      subtitle="Change the email, phone, address and timings customers see on the Contact Us page. Changes go live as soon as you save."
      action={
        <a href="/contact" target="_blank" rel="noopener noreferrer" className={btnGhost}>
          View page
        </a>
      }
    />
  );

  if (loadError && !draft) {
    return (
      <>
        {header}
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="text-sm font-semibold text-red-700">{loadError}</p>
          <button
            onClick={() => {
              setLoadError("");
              setTick((t) => t + 1);
            }}
            className={`${btnGhost} mt-4`}
          >
            Try again
          </button>
        </div>
      </>
    );
  }

  if (!draft) {
    return (
      <>
        {header}
        <div className="max-w-3xl" aria-busy="true" aria-label="Loading">
          <div className="h-96 animate-pulse rounded-2xl border border-green-100 bg-white" />
        </div>
      </>
    );
  }

  return (
    <>
      {header}

      <div className="max-w-3xl space-y-6">
        <section className="space-y-4 rounded-2xl border border-green-100 bg-white p-6 shadow-sm">
          <TextField label="Intro line" maxLength={200} value={draft.intro} onChange={(v) => setField("intro", v)} error={errors.intro} hint="Shown under the heading. Optional." />

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Email" required inputMode="email" maxLength={100} value={draft.email} onChange={(v) => setField("email", v)} error={errors.email} placeholder="hello@yourbrand.com" />
            <TextField label="Phone" required maxLength={30} value={draft.phone} onChange={(v) => setField("phone", v)} error={errors.phone} placeholder="+91 98765 43210" hint="Shown to customers. The Call button dials this number." />
          </div>

          <TextField
            label="WhatsApp number"
            inputMode="numeric"
            maxLength={20}
            value={draft.whatsapp}
            onChange={(v) => setField("whatsapp", v)}
            error={errors.whatsapp}
            placeholder="919876543210"
            hint="Digits only, with the country code (India: 91 first). Leave empty to hide the WhatsApp button."
          />

          <TextField label="Timings" maxLength={100} value={draft.hours} onChange={(v) => setField("hours", v)} error={errors.hours} placeholder="Mon to Sat, 10:00 AM to 6:00 PM" hint="Optional." />

          <TextField
            label="Address"
            multiline
            maxLength={300}
            value={draft.address}
            onChange={(v) => setField("address", v)}
            error={errors.address}
            placeholder={"Your Street, Your Area\nYour City, State 000000"}
            hint="One line per row. Leave empty to hide the address card."
          />
        </section>

        <div className="flex flex-wrap items-center gap-3">
          <button onClick={() => void handleSave()} disabled={saving} className={btnPrimary}>
            {saving ? "Saving..." : "Save changes"}
          </button>
          {updatedAt && <span className="text-xs text-green-900/60">Last saved {fmtDate(updatedAt)}</span>}
          {notice && (
            <span role="status" className="text-sm font-semibold text-green-700">
              {notice}
            </span>
          )}
          {formError && (
            <span role="alert" className="text-sm font-medium text-red-600">
              {formError}
            </span>
          )}
        </div>
      </div>
    </>
  );
}