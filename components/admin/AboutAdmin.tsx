"use client";

/**
 * FILE PATH: components/admin/AboutAdmin.tsx
 * Page: /admin/about
 *
 * Real API: GET / PUT /api/admin/pages/about
 */
import { useEffect, useState } from "react";
import { HiOutlinePlus, HiOutlineTrash } from "react-icons/hi2";
import { adminApi } from "@/data/admin";
import { updateAboutCache } from "@/hooks/useAboutContent";
import { PageHeader, TextField, btnGhost, btnPrimary, iconBtn } from "./ui";

const MAX_VALUES = 6;

type Value = { emoji: string; title: string; text: string };
type Draft = { title: string; story: string; values: Value[] };
type AboutDoc = Draft & { updatedAt?: string | null };

const toDraft = (a: AboutDoc): Draft => ({ title: a.title ?? "", story: a.story ?? "", values: Array.isArray(a.values) ? a.values : [] });
const fmtDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "";

export default function AboutAdmin() {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loadError, setLoadError] = useState("");
  const [tick, setTick] = useState(0);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void adminApi<{ about: AboutDoc }>("/api/admin/pages/about").then((res) => {
      if (cancelled) return;
      if (res.ok) {
        setDraft(toDraft(res.data.about));
        setUpdatedAt(res.data.about.updatedAt ?? null);
        setLoadError("");
      } else {
        setLoadError(res.error);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [tick]);

  const clear = (key: string) => {
    setErrors((e) => ({ ...e, [key]: "" }));
    setNotice("");
  };
  const setTop = (patch: Partial<Pick<Draft, "title" | "story">>, key: string) => {
    setDraft((d) => (d ? { ...d, ...patch } : d));
    clear(key);
  };
  const setValue = (i: number, patch: Partial<Value>, key: string) => {
    setDraft((d) => (d ? { ...d, values: d.values.map((v, j) => (j === i ? { ...v, ...patch } : v)) } : d));
    clear(key);
  };
  const addValue = () => {
    setDraft((d) => (d && d.values.length < MAX_VALUES ? { ...d, values: [...d.values, { emoji: "✨", title: "", text: "" }] } : d));
    setNotice("");
  };
  const removeValue = (i: number) => {
    setDraft((d) => (d ? { ...d, values: d.values.filter((_, j) => j !== i) } : d));
    setErrors({});
    setNotice("");
  };

  const handleSave = async () => {
    if (!draft || saving) return;
    setSaving(true);
    setFormError("");
    setNotice("");
    const res = await adminApi<{ about: AboutDoc }>("/api/admin/pages/about", {
      method: "PUT",
      body: { title: draft.title, story: draft.story, values: draft.values },
    });
    setSaving(false);

    if (!res.ok) {
      const fields = (res as unknown as { data?: { fields?: Record<string, string> } }).data?.fields;
      setErrors(fields ?? {});
      setFormError(res.error);
      return;
    }
    const saved = toDraft(res.data.about);
    setDraft(saved);
    setUpdatedAt(res.data.about.updatedAt ?? null);
    setErrors({});
    updateAboutCache(saved); // customer page par turant naya content
    setNotice("Saved. Your About page is updated.");
  };

  const header = (
    <PageHeader
      title="About Page"
      subtitle="Change what customers read on the Our Story page. Changes go live as soon as you save."
      action={
        <a href="/about" target="_blank" rel="noopener noreferrer" className={btnGhost}>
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
        <div className="max-w-3xl space-y-4" aria-busy="true" aria-label="Loading">
          <div className="h-56 animate-pulse rounded-2xl border border-green-100 bg-white" />
          <div className="h-40 animate-pulse rounded-2xl border border-green-100 bg-white" />
        </div>
      </>
    );
  }

  return (
    <>
      {header}

      <div className="max-w-3xl space-y-6">
        {/* ---------- Heading + story ---------- */}
        <section className="space-y-4 rounded-2xl border border-green-100 bg-white p-6 shadow-sm">
          <TextField label="Heading" required maxLength={80} value={draft.title} onChange={(v) => setTop({ title: v }, "title")} error={errors.title} placeholder="Our Story" />
          <TextField
            label="Story"
            required
            multiline
            maxLength={4000}
            value={draft.story}
            onChange={(v) => setTop({ story: v }, "story")}
            error={errors.story}
            hint="Leave one empty line between paragraphs to start a new paragraph."
            placeholder="Tell customers about your brand..."
          />
          <p className="text-right text-[11px] text-green-900/60">{draft.story.length} / 4000</p>
        </section>

        {/* ---------- Value cards ---------- */}
        <section className="rounded-2xl border border-green-100 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-green-950">Cards under the story</h3>
              <p className="text-sm text-green-900/70">Up to {MAX_VALUES} small cards, for example what you stand for. You can remove all of them.</p>
            </div>
            <button onClick={addValue} disabled={draft.values.length >= MAX_VALUES} className={btnGhost}>
              <HiOutlinePlus size={18} />
              Add card
            </button>
          </div>

          {draft.values.length === 0 ? (
            <p className="mt-4 rounded-xl bg-green-50/70 px-4 py-3 text-sm text-green-900/70">No cards. The page will show only the story.</p>
          ) : (
            <ul className="mt-4 space-y-4">
              {draft.values.map((v, i) => (
                <li key={i} className="rounded-xl border border-green-100 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-xs font-bold uppercase tracking-wide text-green-900/60">Card {i + 1}</p>
                    <button onClick={() => removeValue(i)} aria-label={`Remove card ${i + 1}`} className={`${iconBtn} hover:bg-red-50 hover:text-red-600`}>
                      <HiOutlineTrash size={18} />
                    </button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-[110px_1fr]">
                    <TextField label="Emoji" maxLength={8} value={v.emoji} onChange={(x) => setValue(i, { emoji: x }, `values.${i}.emoji`)} error={errors[`values.${i}.emoji`]} placeholder="🌾" />
                    <TextField label="Title" required maxLength={60} value={v.title} onChange={(x) => setValue(i, { title: x }, `values.${i}.title`)} error={errors[`values.${i}.title`]} placeholder="Pure by nature" />
                  </div>
                  <div className="mt-3">
                    <TextField label="Text" required multiline maxLength={300} value={v.text} onChange={(x) => setValue(i, { text: x }, `values.${i}.text`)} error={errors[`values.${i}.text`]} placeholder="One or two short sentences" />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* ---------- Save ---------- */}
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