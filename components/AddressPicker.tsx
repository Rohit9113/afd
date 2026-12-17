// FILE PATH: components/AddressPicker.tsx
"use client";

import { useEffect, useId, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { HiCheck, HiOutlineMapPin, HiOutlinePencilSquare, HiOutlineTrash, HiPlus } from "react-icons/hi2";
import { useAuth } from "@/hooks/useAuth";
import { ADDRESS_LABELS, useAddresses, type Address, type AddressInput } from "@/hooks/useAddresses";

/**
 * "Delivery address" box of the checkout.
 * Shows the customer's saved addresses (server), lets them choose one, add a new one, edit, delete or make one the default.
 * The parent keeps the chosen address:   <AddressPicker selected={address} onSelect={setAddress} />
 * The default address is chosen for the customer automatically.
 */

const STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat", "Haryana", "Himachal Pradesh",
  "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha",
  "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Andaman and Nicobar Islands", "Chandigarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Jammu and Kashmir", "Ladakh",
  "Lakshadweep", "Puducherry",
];

type Form = { label: Address["label"]; fullName: string; phone: string; line1: string; line2: string; city: string; state: string; pincode: string; isDefault: boolean };
type Errors = Partial<Record<keyof Form, string>>;

const emptyForm = (name: string, phone: string): Form => ({ label: "Home", fullName: name, phone, line1: "", line2: "", city: "", state: "", pincode: "", isDefault: false });
const fromAddress = (a: Address): Form => ({ label: a.label, fullName: a.fullName, phone: a.phone, line1: a.line1, line2: a.line2, city: a.city, state: a.state, pincode: a.pincode, isDefault: a.isDefault });

// Same rules as the server, so mistakes are shown before anything is sent
function validate(f: Form): Errors {
  const e: Errors = {};
  const len = (v: string) => v.trim().replace(/\s+/g, " ").length;
  if (len(f.fullName) < 2 || len(f.fullName) > 60) e.fullName = "Enter the full name";
  if (!/^[6-9]\d{9}$/.test(f.phone.replace(/\s+/g, ""))) e.phone = "Enter a valid 10-digit mobile number";
  if (len(f.line1) < 3 || len(f.line1) > 200) e.line1 = "Enter the house number and street";
  if (len(f.line2) > 200) e.line2 = "Up to 200 characters";
  if (len(f.city) < 2) e.city = "Enter the city";
  if (len(f.state) < 2) e.state = "Enter the state";
  if (!/^[1-9]\d{5}$/.test(f.pincode.trim())) e.pincode = "Enter a valid 6-digit pincode";
  return e;
}

function Field({ label, value, onChange, error, placeholder, inputMode, maxLength, autoComplete, list }: {
  label: string; value: string; onChange: (v: string) => void; error?: string; placeholder?: string;
  inputMode?: "text" | "numeric" | "tel"; maxLength?: number; autoComplete?: string; list?: string;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-semibold text-green-950">{label}</label>
      <input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        inputMode={inputMode}
        maxLength={maxLength}
        autoComplete={autoComplete}
        list={list}
        aria-invalid={!!error}
        className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-green-950 outline-none transition placeholder:text-gray-400 focus:ring-4 ${
          error ? "border-red-400 focus:border-red-500 focus:ring-red-500/10" : "border-green-200 focus:border-green-700 focus:ring-green-700/10"
        }`}
      />
      {error && <p role="alert" className="mt-1 text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}

/* ---------- Add / edit form ---------- */
function AddressForm({ initial, canBeDefault, onCancel, onSave }: {
  initial: Form;
  canBeDefault: boolean;
  onCancel: (() => void) | null; // null = there is no saved address yet, so the form cannot be closed
  onSave: (f: Form) => Promise<{ ok: true } | { ok: false; error: string; fields?: Record<string, string> }>;
}) {
  const [f, setF] = useState<Form>(initial);
  const [touched, setTouched] = useState(false);
  const [serverErrors, setServerErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const local = validate(f);
  const err = (k: keyof Form) => (touched ? local[k] : undefined) ?? serverErrors[k];
  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setF((p) => ({ ...p, [k]: v }));
    setServerErrors((p) => ({ ...p, [k]: undefined }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    setFormError("");
    if (Object.keys(local).length || saving) return;
    setSaving(true);
    const res = await onSave(f);
    setSaving(false);
    if (!res.ok) {
      setServerErrors((res.fields ?? {}) as Errors);
      setFormError(res.error);
    }
  };

  return (
    <motion.form
      onSubmit={submit}
      noValidate
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      className="overflow-hidden"
      aria-label="Address form"
    >
      <div className="mt-4 grid gap-3 rounded-2xl border border-green-100 bg-green-50/50 p-4 sm:grid-cols-2">
        <Field label="Full name" value={f.fullName} onChange={(v) => set("fullName", v)} error={err("fullName")} autoComplete="name" maxLength={60} />
        <Field label="Mobile number" value={f.phone} onChange={(v) => set("phone", v.replace(/[^\d\s]/g, ""))} error={err("phone")} inputMode="tel" maxLength={12} autoComplete="tel-national" placeholder="10-digit number" />
        <div className="sm:col-span-2">
          <Field label="House no., building, street" value={f.line1} onChange={(v) => set("line1", v)} error={err("line1")} autoComplete="address-line1" maxLength={200} />
        </div>
        <div className="sm:col-span-2">
          <Field label="Area / landmark (optional)" value={f.line2} onChange={(v) => set("line2", v)} error={err("line2")} autoComplete="address-line2" maxLength={200} />
        </div>
        <Field label="City" value={f.city} onChange={(v) => set("city", v)} error={err("city")} autoComplete="address-level2" maxLength={60} />
        <Field label="State" value={f.state} onChange={(v) => set("state", v)} error={err("state")} autoComplete="address-level1" maxLength={60} list="in-states" />
        <datalist id="in-states">{STATES.map((s) => <option key={s} value={s} />)}</datalist>
        <Field label="Pincode" value={f.pincode} onChange={(v) => set("pincode", v.replace(/\D/g, ""))} error={err("pincode")} inputMode="numeric" maxLength={6} autoComplete="postal-code" placeholder="6 digits" />

        <fieldset>
          <legend className="mb-1 block text-xs font-semibold text-green-950">Save as</legend>
          <div className="flex gap-2">
            {ADDRESS_LABELS.map((l) => (
              <button
                key={l}
                type="button"
                aria-pressed={f.label === l}
                onClick={() => set("label", l)}
                className={`rounded-full border px-4 py-2 text-xs font-bold transition-colors ${f.label === l ? "border-green-800 bg-green-800 text-white" : "border-green-200 bg-white text-green-900 hover:border-green-600"}`}
              >
                {l}
              </button>
            ))}
          </div>
        </fieldset>

        {canBeDefault && (
          <label className="flex items-center gap-2 text-sm font-medium text-green-950 sm:col-span-2">
            <input type="checkbox" checked={f.isDefault} onChange={(e) => set("isDefault", e.target.checked)} className="h-4 w-4 accent-green-700" />
            Make this my default address
          </label>
        )}

        {formError && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700 sm:col-span-2">{formError}</p>}

        <div className="flex flex-wrap gap-3 sm:col-span-2">
          <button type="submit" disabled={saving} className="flex items-center gap-2 rounded-full bg-green-800 px-6 py-2.5 text-sm font-bold text-white shadow hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-70">
            {saving ? (<><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />SAVING...</>) : "SAVE ADDRESS"}
          </button>
          {onCancel && (
            <button type="button" onClick={onCancel} disabled={saving} className="rounded-full border-2 border-green-800 px-6 py-2.5 text-sm font-bold text-green-800 hover:bg-green-800 hover:text-white disabled:opacity-60">
              CANCEL
            </button>
          )}
        </div>
      </div>
    </motion.form>
  );
}

/* ---------- The box ---------- */
export default function AddressPicker({ selected, onSelect }: { selected: Address | null; onSelect: (a: Address | null) => void }) {
  const { user } = useAuth();
  const { status, addresses, max, reload, add, update, remove, makeDefault } = useAddresses();

  const [mode, setMode] = useState<"list" | "new" | { edit: Address }>("list");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  // Keep the parent's choice in step with the list: pick the default one first, and refresh it after an edit
  useEffect(() => {
    if (status !== "ready") return;
    const current = addresses.find((a) => a.id === selected?.id);
    if (current) {
      if (current !== selected) onSelect(current);
      return;
    }
    onSelect(addresses.find((a) => a.isDefault) ?? addresses[0] ?? null);
  }, [status, addresses, selected, onSelect]);

  const formMode = status === "ready" && addresses.length === 0 ? "new" : mode; // nothing saved yet: go straight to the form
  const flash = (t: string) => {
    setNotice(t);
    setTimeout(() => setNotice(""), 3500);
  };

  const toInput = (f: Form): AddressInput => ({
    label: f.label, fullName: f.fullName, phone: f.phone.replace(/\s+/g, ""), line1: f.line1, line2: f.line2,
    city: f.city, state: f.state, pincode: f.pincode.trim(), ...(f.isDefault ? { isDefault: true } : {}),
  });

  const onDelete = async (a: Address) => {
    setBusyId(a.id);
    const res = await remove(a.id);
    setBusyId(null);
    setConfirmId(null);
    flash(res.ok ? "Address deleted." : res.error);
  };

  const onDefault = async (a: Address) => {
    setBusyId(a.id);
    const res = await makeDefault(a.id);
    setBusyId(null);
    flash(res.ok ? "Default address changed." : res.error);
  };

  return (
    <section aria-label="Delivery address" className="mt-6 rounded-2xl border border-white bg-white/90 p-5 shadow-md backdrop-blur-sm">
      <h2 className="flex items-center gap-2 text-lg font-bold text-green-950">
        <HiOutlineMapPin className="text-green-700" /> Delivery address
      </h2>

      {status === "loading" && (
        <div aria-busy="true" className="mt-4 space-y-3">
          {[0, 1].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-green-900/10" />)}
        </div>
      )}

      {status === "error" && (
        <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700">
          <span>Could not load your addresses. Please check your internet.</span>
          <button onClick={() => void reload()} className="rounded-full bg-red-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-red-700">TRY AGAIN</button>
        </div>
      )}

      {status === "ready" && addresses.length > 0 && (
        <ul role="radiogroup" aria-label="Saved addresses" className="mt-4 space-y-3">
          {addresses.map((a) => {
            const isSel = selected?.id === a.id;
            return (
              <li key={a.id} className={`rounded-2xl border-2 p-4 transition-colors ${isSel ? "border-green-700 bg-green-50" : "border-green-100 bg-white"}`}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={isSel}
                  onClick={() => onSelect(a)}
                  className="flex w-full items-start gap-3 text-left"
                >
                  <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${isSel ? "border-green-700 bg-green-700 text-white" : "border-green-300"}`}>
                    {isSel && <HiCheck size={12} />}
                  </span>
                  <span className="min-w-0 flex-1 text-sm text-green-950">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-bold">{a.fullName}</span>
                      <span className="rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-bold text-green-800">{a.label}</span>
                      {a.isDefault && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-700">Default</span>}
                    </span>
                    <span className="mt-1 block text-green-900/80">
                      {a.line1}{a.line2 ? `, ${a.line2}` : ""}, {a.city}, {a.state} - {a.pincode}
                    </span>
                    <span className="mt-0.5 block text-green-900/70">Mobile: {a.phone}</span>
                  </span>
                </button>

                <div className="mt-3 flex flex-wrap items-center gap-3 pl-8 text-xs font-semibold">
                  <button type="button" onClick={() => { setMode({ edit: a }); setConfirmId(null); }} className="flex items-center gap-1 text-green-700 hover:underline">
                    <HiOutlinePencilSquare /> Edit
                  </button>
                  {!a.isDefault && (
                    <button type="button" onClick={() => void onDefault(a)} disabled={busyId === a.id} className="text-green-700 hover:underline disabled:opacity-50">
                      Make default
                    </button>
                  )}
                  {confirmId === a.id ? (
                    <span className="flex items-center gap-2 text-red-600">
                      Delete this address?
                      <button type="button" onClick={() => void onDelete(a)} disabled={busyId === a.id} className="rounded-full bg-red-600 px-3 py-1 text-white hover:bg-red-700 disabled:opacity-60">Yes, delete</button>
                      <button type="button" onClick={() => setConfirmId(null)} className="underline">No</button>
                    </span>
                  ) : (
                    <button type="button" onClick={() => setConfirmId(a.id)} className="flex items-center gap-1 text-red-600 hover:underline">
                      <HiOutlineTrash /> Delete
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {notice && <p role="status" className="mt-3 text-sm font-medium text-green-800">{notice}</p>}

      <AnimatePresence initial={false}>
        {status === "ready" && formMode === "new" && (
          <AddressForm
            key="new"
            initial={emptyForm(user?.name ?? "", user?.phone ?? "")}
            canBeDefault={addresses.length > 0}
            onCancel={addresses.length > 0 ? () => setMode("list") : null}
            onSave={async (f) => {
              const res = await add(toInput(f));
              if (res.ok) {
                if (res.address) onSelect(res.address); // the address just saved is the one to deliver to
                setMode("list");
                flash("Address saved.");
              }
              return res.ok ? { ok: true } : res;
            }}
          />
        )}
        {status === "ready" && typeof formMode === "object" && (
          <AddressForm
            key={formMode.edit.id}
            initial={fromAddress(formMode.edit)}
            canBeDefault={!formMode.edit.isDefault}
            onCancel={() => setMode("list")}
            onSave={async (f) => {
              const res = await update(formMode.edit.id, toInput(f));
              if (res.ok) {
                setMode("list");
                flash("Address updated.");
              }
              return res.ok ? { ok: true } : res;
            }}
          />
        )}
      </AnimatePresence>

      {status === "ready" && formMode === "list" && addresses.length > 0 && (
        addresses.length >= max ? (
          <p className="mt-4 text-xs font-medium text-green-900/70">You have saved {max} addresses, the most allowed. Delete one to add another.</p>
        ) : (
          <button type="button" onClick={() => { setMode("new"); setConfirmId(null); }} className="mt-4 flex items-center gap-2 rounded-full border-2 border-green-800 px-5 py-2 text-sm font-bold text-green-800 hover:bg-green-800 hover:text-white">
            <HiPlus /> ADD NEW ADDRESS
          </button>
        )
      )}
    </section>
  );
}