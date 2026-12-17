"use client";

/**
 * FILE PATH: components/admin/ui.tsx
 *
 * Admin panel ke chhote reusable pieces: Modal, ConfirmDialog, input fields,
 * Toggle, ImageField (real upload), ColorPicker, PageHeader, EmptyState, Pager.
 */
import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { HiOutlineArrowUpTray, HiOutlineChevronLeft, HiOutlineChevronRight, HiOutlinePhoto, HiOutlineXMark } from "react-icons/hi2";
import { assetUrl } from "@/lib/api";
import { uploadAdminImage } from "@/data/adminImages";

export const SPRING = { type: "spring" as const, stiffness: 400, damping: 17 };

/* ---------- Card background colours ----------
 * Tailwind ko class ka naam source code me literal chahiye. Server bhi yahi list maanta hai (lib/constants.ts).
 */
export const COLOR_OPTIONS = [
  { value: "bg-amber-100", label: "Amber" },
  { value: "bg-amber-50", label: "Cream" },
  { value: "bg-orange-100", label: "Orange" },
  { value: "bg-yellow-100", label: "Yellow" },
  { value: "bg-lime-100", label: "Lime" },
  { value: "bg-green-100", label: "Green" },
  { value: "bg-emerald-100", label: "Emerald" },
  { value: "bg-sky-100", label: "Sky" },
  { value: "bg-rose-100", label: "Rose" },
  { value: "bg-red-100", label: "Red" },
  { value: "bg-stone-200", label: "Stone" },
];

export const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-full bg-green-800 px-5 py-2.5 text-sm font-bold text-white shadow transition-colors hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60";
export const btnGhost =
  "inline-flex items-center justify-center gap-2 rounded-full border-2 border-green-200 bg-white px-5 py-2 text-sm font-bold text-green-900 transition-colors hover:border-green-400 disabled:opacity-60";
export const btnDanger =
  "inline-flex items-center justify-center gap-2 rounded-full bg-red-600 px-5 py-2.5 text-sm font-bold text-white shadow transition-colors hover:bg-red-700 disabled:opacity-60";
export const iconBtn =
  "flex h-9 w-9 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-green-50 hover:text-green-800 disabled:opacity-30 disabled:hover:bg-transparent";

const inputBase =
  "w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-green-950 outline-none transition placeholder:text-gray-400 focus:ring-4";
const inputOk = "border-green-200 focus:border-green-700 focus:ring-green-700/10";
const inputBad = "border-red-400 focus:border-red-500 focus:ring-red-500/10";

/* ---------- Page header ---------- */
export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-2xl font-bold text-green-950">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-green-900/70">{subtitle}</p>}
        <span className="mt-2 block h-1 w-14 rounded-full bg-linear-to-r from-green-700 to-amber-400" />
      </div>
      {action}
    </div>
  );
}

export function EmptyState({ emoji = "📭", text }: { emoji?: string; text: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-green-200 bg-white p-10 text-center">
      <span className="text-5xl">{emoji}</span>
      <p className="mt-3 text-sm font-semibold text-green-950">{text}</p>
    </div>
  );
}

/* ---------- Pager (Previous / Next) ---------- */
export function Pager({
  page,
  hasNext,
  onPage,
  info,
  busy,
}: {
  page: number;
  hasNext: boolean;
  onPage: (page: number) => void;
  info?: string;
  busy?: boolean;
}) {
  if (page <= 1 && !hasNext) return info ? <p className="mt-4 text-center text-xs text-green-900/60">{info}</p> : null;
  return (
    <div className="mt-5 flex items-center justify-between gap-3">
      <button onClick={() => onPage(page - 1)} disabled={page <= 1 || busy} className={btnGhost}>
        <HiOutlineChevronLeft size={16} />
        Previous
      </button>
      <span className="text-xs font-semibold text-green-900/70">
        Page {page}
        {info ? ` · ${info}` : ""}
      </span>
      <button onClick={() => onPage(page + 1)} disabled={!hasNext || busy} className={btnGhost}>
        Next
        <HiOutlineChevronRight size={16} />
      </button>
    </div>
  );
}

/* ---------- Modal ---------- */
export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  wide,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  // Escape se band + peeche ka page scroll na ho
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-70 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, y: 50, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className={`flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl ${
              wide ? "max-w-2xl" : "max-w-lg"
            }`}
          >
            <div className="flex items-center justify-between gap-4 border-b border-green-100 px-6 py-4">
              <h3 className="text-lg font-bold text-green-950">{title}</h3>
              <button onClick={onClose} aria-label="Close" className={iconBtn}>
                <HiOutlineXMark size={22} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
            {footer && <div className="flex flex-wrap items-center justify-end gap-3 border-t border-green-100 px-6 py-4">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Delete",
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onCancel}
      footer={
        <>
          <button onClick={onCancel} className={btnGhost}>
            Cancel
          </button>
          <button onClick={onConfirm} className={btnDanger}>
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-sm text-green-900/80">{message}</p>
    </Modal>
  );
}

/* ---------- Fields ---------- */
type FieldShell = { label: string; error?: string; hint?: string; required?: boolean };

function FieldWrap({ label, error, hint, required, id, children }: FieldShell & { id: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-semibold text-green-950">
        {label}
        {required && <span className="text-red-500"> *</span>}
      </label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-green-900/60">{hint}</p>}
      {error && (
        <p role="alert" className="mt-1 text-xs font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextField({
  label,
  value,
  onChange,
  error,
  hint,
  required,
  placeholder,
  multiline,
  inputMode,
  maxLength,
  type,
}: FieldShell & {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
  inputMode?: "text" | "numeric" | "decimal" | "email";
  maxLength?: number;
  type?: "text" | "email" | "password";
}) {
  const id = useId();
  const cls = `${inputBase} ${error ? inputBad : inputOk}`;
  return (
    <FieldWrap id={id} label={label} error={error} hint={hint} required={required}>
      {multiline ? (
        <textarea
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={4}
          maxLength={maxLength}
          aria-invalid={!!error}
          className={`${cls} resize-y`}
        />
      ) : (
        <input
          id={id}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          inputMode={inputMode}
          maxLength={maxLength}
          aria-invalid={!!error}
          className={cls}
        />
      )}
    </FieldWrap>
  );
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  error,
  hint,
  required,
}: FieldShell & { value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  const id = useId();
  return (
    <FieldWrap id={id} label={label} error={error} hint={hint} required={required}>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={`${inputBase} ${error ? inputBad : inputOk}`}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldWrap>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? "bg-green-600" : "bg-gray-300"}`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? "left-5.5" : "left-0.5"}`}
      />
    </button>
  );
}

export function ToggleField({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl bg-green-50/70 px-4 py-3">
      <div>
        <p className="text-sm font-semibold text-green-950">{label}</p>
        {hint && <p className="text-xs text-green-900/60">{hint}</p>}
      </div>
      <Toggle checked={checked} onChange={onChange} label={label} />
    </div>
  );
}

/* ---------- Colour picker ---------- */
export function ColorPicker({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <p className="mb-1 block text-xs font-semibold text-green-950">{label}</p>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
        {COLOR_OPTIONS.map((c) => (
          <button
            key={c.value}
            type="button"
            role="radio"
            aria-checked={value === c.value}
            aria-label={c.label}
            title={c.label}
            onClick={() => onChange(c.value)}
            className={`h-8 w-8 rounded-full border-2 ${c.value} ${value === c.value ? "border-green-800 ring-2 ring-green-300" : "border-white shadow"}`}
          />
        ))}
      </div>
    </div>
  );
}

/* ---------- Image upload ---------- */
// Image sirf site ka path ("/images/x.png", "/api/images/<id>") ya https link ho sakti hai.
// (Server "data:" wali base64 image nahi leta, isliye photo pehle upload hoti hai.)
export const isValidImage = (v: string) => /^\/(?!\/)\S*$/.test(v) || /^https:\/\/\S+$/.test(v);

export function ImageField({
  label,
  value,
  onChange,
  error,
  hint,
  onBusyChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  hint?: string;
  /** Upload chalte waqt true. Parent isse "Save" ko rok sakta hai. */
  onBusyChange?: (busy: boolean) => void;
}) {
  const id = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [broken, setBroken] = useState(false);

  const uploaded = value.startsWith("/api/images/"); // server par upload ki hui photo

  const setBusyBoth = (b: boolean) => {
    setBusy(b);
    onBusyChange?.(b);
  };

  const handleFile = async (file?: File) => {
    if (!file) return;
    setUploadError("");
    setBusyBoth(true);
    const res = await uploadAdminImage(file);
    if (res.ok) {
      onChange(res.url);
      setBroken(false);
    } else {
      setUploadError(res.error);
    }
    setBusyBoth(false);
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-semibold text-green-950">
        {label}
      </label>

      <div className="flex items-start gap-3">
        <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-green-200 bg-green-50 text-3xl text-green-700/50">
          {value && !broken ? (
            <Image src={assetUrl(value) ?? value} alt="" fill unoptimized sizes="80px" onError={() => setBroken(true)} className="object-contain p-1" />
          ) : (
            <HiOutlinePhoto />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className={btnGhost}>
              <HiOutlineArrowUpTray size={16} />
              {busy ? "Uploading..." : "Upload photo"}
            </button>
            {value && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  onChange("");
                  setBroken(false);
                }}
                className="rounded-full px-3 text-sm font-semibold text-red-600 hover:underline disabled:opacity-50"
              >
                Remove
              </button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            hidden
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />

          {/* Ya site ka path likho (public folder ki image) */}
          <input
            id={id}
            value={uploaded ? "" : value}
            onChange={(e) => {
              onChange(e.target.value.trim());
              setBroken(false);
            }}
            placeholder={uploaded ? "Photo uploaded" : "or path like /images/ghee.png"}
            className={`${inputBase} ${error ? inputBad : inputOk}`}
          />
        </div>
      </div>

      {hint && !error && !uploadError && <p className="mt-1 text-xs text-green-900/60">{hint}</p>}
      {(error || uploadError) && (
        <p role="alert" className="mt-1 text-xs font-medium text-red-600">
          {error || uploadError}
        </p>
      )}
    </div>
  );
}