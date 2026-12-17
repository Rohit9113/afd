"use client";

/**
 * FILE PATH: components/admin/CrudList.tsx
 *
 * Ek reusable "list + add + edit + delete (+ reorder)" screen, REAL API se.
 * Isse bane screens: Product Types, Brand Experience, Reviews, Announcement Bar.
 *
 * Har screen batati hai:
 *   endpoint : "/api/admin/announcements"   (list GET, add POST, edit PUT /:id, delete DELETE /:id, order PUT /reorder)
 *   listKey  : list ka naam jo GET ke jawab me aata hai ("announcements", "cards", "reviews", "categories")
 *   toBody   : form ka data -> server ko jaane wala body
 */
import { useEffect, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import {
  HiOutlineArrowDown,
  HiOutlineArrowUp,
  HiOutlinePencilSquare,
  HiOutlinePlus,
  HiOutlineTrash,
} from "react-icons/hi2";
import { adminApi } from "@/data/admin";
import { assetUrl } from "@/lib/api";
import {
  ConfirmDialog,
  EmptyState,
  ImageField,
  Modal,
  PageHeader,
  SelectField,
  TextField,
  ToggleField,
  btnGhost,
  btnPrimary,
  iconBtn,
  isValidImage,
} from "./ui";

export type CrudField = {
  key: string;
  label: string;
  type: "text" | "textarea" | "image" | "toggle" | "select";
  required?: boolean;
  placeholder?: string;
  hint?: string;
  options?: { value: string; label: string }[];
};

export type CrudRow = {
  title: string;
  subtitle?: string;
  badge?: string;
  image?: string;
  emoji?: string;
  off?: boolean; // dhundhla dikhao (inactive)
};

type Draft = Record<string, unknown>;

type Props<T extends { id: string }> = {
  endpoint: string;
  listKey: string;
  title: string;
  subtitle: string;
  singular: string; // "product type", "review"...
  fields: CrudField[];
  blank: () => Draft;
  describe: (item: T) => CrudRow;
  emptyText: string;
  reorderable?: boolean;
  toBody: (draft: Draft, existing?: T) => Record<string, unknown>; // server ko kya bhejna hai
  deleteNote?: (item: T) => string | undefined; // delete ke confirm me extra line
};

type Result<T> = { key: number; items: T[]; error: string };

export default function CrudList<T extends { id: string }>({
  endpoint,
  listKey,
  title,
  subtitle,
  singular,
  fields,
  blank,
  describe,
  emptyText,
  reorderable,
  toBody,
  deleteNote,
}: Props<T>) {
  const [tick, setTick] = useState(0); // list dobara mangwane ke liye
  const [result, setResult] = useState<Result<T> | null>(null);

  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [draft, setDraft] = useState<Draft>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState<T | null>(null);
  const [actionError, setActionError] = useState("");
  const [moving, setMoving] = useState(false);

  const items = result?.items ?? [];
  const loading = result?.key !== tick;
  const reload = () => setTick((t) => t + 1);

  /* ----- list (server se) ----- */
  useEffect(() => {
    let cancelled = false;
    void adminApi<Record<string, unknown>>(endpoint).then((res) => {
      if (cancelled) return;
      if (res.ok) {
        const raw = res.data[listKey];
        setResult({ key: tick, items: Array.isArray(raw) ? (raw as T[]) : [], error: "" });
      } else {
        setResult((prev) => ({ key: tick, items: prev?.items ?? [], error: res.error }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [endpoint, listKey, tick]);

  /* ----- add / edit ----- */
  const openNew = () => {
    setDraft(blank());
    setErrors({});
    setFormError("");
    setEditingId("new");
  };

  const openEdit = (item: T) => {
    setDraft({ ...(item as unknown as Draft) });
    setErrors({});
    setFormError("");
    setEditingId(item.id);
  };

  const close = () => {
    if (saving) return;
    setEditingId(null);
  };

  const setField = (key: string, value: unknown) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setErrors((e) => ({ ...e, [key]: "" }));
  };

  const handleSave = async () => {
    if (saving || uploading) return;

    const errs: Record<string, string> = {};
    for (const f of fields) {
      const v = draft[f.key];
      if (f.required && (typeof v === "string" ? !v.trim() : !v)) errs[f.key] = `${f.label} is required`;
      if (f.type === "image" && typeof v === "string" && v && !isValidImage(v)) errs[f.key] = "Upload a photo, or use a path starting with /";
    }
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }

    // Text ke aage-peeche ke space hatao
    const clean: Draft = { ...draft };
    for (const k of Object.keys(clean)) if (typeof clean[k] === "string") clean[k] = (clean[k] as string).trim();

    const isNew = editingId === "new";
    const existing = isNew ? undefined : items.find((it) => it.id === editingId);

    setSaving(true);
    setFormError("");
    const res = await adminApi(isNew ? endpoint : `${endpoint}/${editingId}`, {
      method: isNew ? "POST" : "PUT",
      body: toBody(clean, existing),
    });
    setSaving(false);

    if (!res.ok) {
      if (res.data?.fields) setErrors(res.data.fields); // server ne jo field galat bataya
      setFormError(res.error);
      return;
    }

    setEditingId(null);
    setActionError("");
    reload();
  };

  /* ----- delete ----- */
  const handleDelete = async () => {
    if (!deleting) return;
    const target = deleting;
    setDeleting(null);
    setActionError("");
    const res = await adminApi(`${endpoint}/${target.id}`, { method: "DELETE" });
    if (!res.ok) {
      setActionError(res.error);
      return;
    }
    reload();
  };

  /* ----- order badalna (PUT /reorder, poori list ki ids naye order me) ----- */
  const move = async (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (moving || target < 0 || target >= items.length) return;

    const before = items;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    setResult((r) => (r ? { ...r, items: next } : r)); // turant dikhao

    setMoving(true);
    setActionError("");
    const res = await adminApi(`${endpoint}/reorder`, { method: "PUT", body: { ids: next.map((it) => it.id) } });
    setMoving(false);

    if (!res.ok) {
      setResult((r) => (r ? { ...r, items: before } : r)); // server ne mana kiya: wapas
      setActionError(res.error);
      if (res.status === 409) reload(); // list badal chuki hai, fresh lao
    }
  };

  return (
    <>
      <PageHeader
        title={title}
        subtitle={subtitle}
        action={
          <button onClick={openNew} className={btnPrimary}>
            <HiOutlinePlus size={18} />
            Add {singular}
          </button>
        }
      />

      {actionError && (
        <p role="alert" className="mb-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {actionError}
        </p>
      )}

      {result === null ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="h-20 animate-pulse rounded-2xl border border-green-100 bg-white" />
          ))}
        </div>
      ) : result.error && items.length === 0 ? (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="text-sm font-semibold text-red-700">{result.error}</p>
          <button onClick={reload} className={`${btnGhost} mt-4`}>
            Try again
          </button>
        </div>
      ) : items.length === 0 ? (
        <EmptyState text={emptyText} />
      ) : (
        <>
          {result.error && (
            <p role="alert" className="mb-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              {result.error}{" "}
              <button onClick={reload} className="font-bold underline">
                Try again
              </button>
            </p>
          )}
          <ul className={`space-y-3 transition-opacity ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
            <AnimatePresence initial={false} mode="popLayout">
              {items.map((item, i) => {
                const row = describe(item);
                const img = row.image ? (assetUrl(row.image) ?? row.image) : undefined;
                return (
                  <motion.li
                    key={item.id}
                    layout
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: row.off ? 0.55 : 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.25 }}
                    className="flex items-center gap-4 rounded-2xl border border-green-100 bg-white p-4 shadow-sm"
                  >
                    {(row.emoji || img) && (
                      <span className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-green-50 text-3xl ring-1 ring-green-100">
                        {img ? <Image src={img} alt="" fill unoptimized sizes="56px" className="object-cover" /> : row.emoji}
                      </span>
                    )}

                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-green-950">
                        <span className="truncate">{row.title}</span>
                        {row.badge && (
                          <span className="rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-green-800">
                            {row.badge}
                          </span>
                        )}
                      </p>
                      {row.subtitle && <p className="mt-0.5 line-clamp-2 text-xs text-green-900/70">{row.subtitle}</p>}
                    </div>

                    <div className="flex shrink-0 items-center">
                      {reorderable && (
                        <>
                          <button onClick={() => void move(i, -1)} disabled={i === 0 || moving} aria-label="Move up" className={iconBtn}>
                            <HiOutlineArrowUp size={18} />
                          </button>
                          <button onClick={() => void move(i, 1)} disabled={i === items.length - 1 || moving} aria-label="Move down" className={iconBtn}>
                            <HiOutlineArrowDown size={18} />
                          </button>
                        </>
                      )}
                      <button onClick={() => openEdit(item)} aria-label={`Edit ${row.title}`} className={iconBtn}>
                        <HiOutlinePencilSquare size={19} />
                      </button>
                      <button
                        onClick={() => setDeleting(item)}
                        aria-label={`Delete ${row.title}`}
                        className={`${iconBtn} hover:bg-red-50 hover:text-red-600`}
                      >
                        <HiOutlineTrash size={19} />
                      </button>
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        </>
      )}

      {/* ---------- Add / Edit ---------- */}
      <Modal
        open={editingId !== null}
        title={editingId === "new" ? `Add ${singular}` : `Edit ${singular}`}
        onClose={close}
        footer={
          <>
            {formError && (
              <p role="alert" className="mr-auto text-xs font-medium text-red-600">
                {formError}
              </p>
            )}
            <button onClick={close} disabled={saving} className={btnGhost}>
              Cancel
            </button>
            <button onClick={() => void handleSave()} disabled={saving || uploading} className={btnPrimary}>
              {saving ? "Saving..." : uploading ? "Uploading photo..." : editingId === "new" ? "Add" : "Save changes"}
            </button>
          </>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSave();
          }}
          className="space-y-4"
        >
          {fields.map((f) => {
            const value = draft[f.key];
            const error = errors[f.key] || undefined;
            if (f.type === "toggle")
              return <ToggleField key={f.key} label={f.label} hint={f.hint} checked={!!value} onChange={(v) => setField(f.key, v)} />;
            if (f.type === "image")
              return (
                <ImageField
                  key={f.key}
                  label={f.label}
                  hint={f.hint}
                  value={String(value ?? "")}
                  onChange={(v) => setField(f.key, v)}
                  onBusyChange={setUploading}
                  error={error}
                />
              );
            if (f.type === "select")
              return (
                <SelectField key={f.key} label={f.label} hint={f.hint} required={f.required} value={String(value ?? "")} onChange={(v) => setField(f.key, v)} options={f.options ?? []} error={error} />
              );
            return (
              <TextField
                key={f.key}
                label={f.label}
                hint={f.hint}
                required={f.required}
                placeholder={f.placeholder}
                multiline={f.type === "textarea"}
                value={String(value ?? "")}
                onChange={(v) => setField(f.key, v)}
                error={error}
              />
            );
          })}
          {/* Enter dabane par form submit ho */}
          <button type="submit" hidden />
        </form>
      </Modal>

      {/* ---------- Delete ---------- */}
      <ConfirmDialog
        open={deleting !== null}
        title={`Delete ${singular}?`}
        message={`"${deleting ? describe(deleting).title : ""}" will be removed from the website. ${
          deleting ? (deleteNote?.(deleting) ?? "") : ""
        }`}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}