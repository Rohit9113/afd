"use client";

/**
 * FILE PATH: components/admin/SettingsAdmin.tsx
 * Page: /admin/settings
 *
 * Real API: GET / PUT /api/admin/settings (shipping fee, free shipping limit)
 *           PATCH /api/admin/password (admin ka apna password)
 */
import { useEffect, useState } from "react";
import { adminApi, changeAdminPassword } from "@/data/admin";
import { PageHeader, TextField, btnGhost, btnPrimary } from "./ui";

/* ---------- Shipping ---------- */
type Settings = { shippingFee: number; freeShippingMin: number };

// Server jaisa hi rule: 0 se max tak, 2 decimal tak
const moneyProblem = (text: string, max: number, label: string): string | undefined => {
  const n = Number(text);
  if (!text.trim() || Number.isNaN(n)) return `Enter ${label} as a number`;
  if (n < 0 || n > max) return `${label[0].toUpperCase()}${label.slice(1)} must be from 0 to ${max}`;
  if (Math.round(n * 100) !== n * 100) return "Use at most 2 decimal places";
  return undefined;
};

function ShippingCard() {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState("");
  const [tick, setTick] = useState(0);
  const [saved, setSaved] = useState<Settings | null>(null);
  const [fee, setFee] = useState("");
  const [min, setMin] = useState("");
  const [errors, setErrors] = useState<{ shippingFee?: string; freeShippingMin?: string }>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void adminApi<{ settings: Settings }>("/api/admin/settings").then((res) => {
      if (cancelled) return;
      if (res.ok) {
        setSaved(res.data.settings);
        setFee(String(res.data.settings.shippingFee));
        setMin(String(res.data.settings.freeShippingMin));
        setStatus("ready");
      } else {
        setLoadError(res.error);
        setStatus("error");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [tick]);

  const retry = () => {
    setStatus("loading");
    setTick((t) => t + 1);
  };

  const dirty = !!saved && (Number(fee) !== saved.shippingFee || Number(min) !== saved.freeShippingMin);

  const handleSave = async () => {
    if (saving) return;
    const errs = {
      shippingFee: moneyProblem(fee, 10000, "shipping fee"),
      freeShippingMin: moneyProblem(min, 1000000, "free shipping limit"),
    };
    setErrors(errs);
    setDone(false);
    if (errs.shippingFee || errs.freeShippingMin) return;

    setSaving(true);
    setFormError("");
    const res = await adminApi<{ settings: Settings }>("/api/admin/settings", {
      method: "PUT",
      body: { shippingFee: Number(fee), freeShippingMin: Number(min) },
    });
    setSaving(false);

    if (!res.ok) {
      if (res.data?.fields) setErrors(res.data.fields);
      setFormError(res.error);
      return;
    }
    const next = res.data.settings ?? { shippingFee: Number(fee), freeShippingMin: Number(min) };
    setSaved(next);
    setFee(String(next.shippingFee));
    setMin(String(next.freeShippingMin));
    setDone(true);
  };

  return (
    <section className="max-w-xl rounded-2xl border border-green-100 bg-white p-6 shadow-sm">
      <h3 className="font-bold text-green-950">Shipping</h3>
      <p className="mt-1 text-sm text-green-900/70">Used in every cart and order on the website, right away.</p>

      {status === "loading" && <div className="mt-4 h-32 animate-pulse rounded-xl bg-green-50" aria-busy="true" aria-label="Loading settings" />}

      {status === "error" && (
        <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-center">
          <p className="text-sm font-semibold text-red-700">{loadError}</p>
          <button onClick={retry} className={`${btnGhost} mt-3`}>
            Try again
          </button>
        </div>
      )}

      {status === "ready" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSave();
          }}
          className="mt-4 space-y-4"
        >
          <TextField
            label="Shipping fee (₹)"
            inputMode="decimal"
            value={fee}
            onChange={(v) => {
              setFee(v);
              setDone(false);
              setErrors((e) => ({ ...e, shippingFee: undefined }));
            }}
            error={errors.shippingFee}
            hint="Charged when the order is below the free shipping limit"
          />
          <TextField
            label="Free shipping above (₹)"
            inputMode="decimal"
            value={min}
            onChange={(v) => {
              setMin(v);
              setDone(false);
              setErrors((e) => ({ ...e, freeShippingMin: undefined }));
            }}
            error={errors.freeShippingMin}
            hint="Orders of this amount or more get free shipping"
          />

          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={saving || !dirty} className={btnPrimary}>
              {saving ? "Saving..." : "Save settings"}
            </button>
            {formError && (
              <p role="alert" className="text-xs font-medium text-red-600">
                {formError}
              </p>
            )}
            {done && !dirty && (
              <p role="status" className="text-sm font-semibold text-green-700">
                Saved.
              </p>
            )}
          </div>
        </form>
      )}
    </section>
  );
}

/* ---------- Admin password ---------- */
// Server ke jaise hi rules (lib/validate.ts)
const RULES = [
  { label: "at least 8 characters", test: (p: string) => p.length >= 8 },
  { label: "one capital letter (A-Z)", test: (p: string) => /[A-Z]/.test(p) },
  { label: "one small letter (a-z)", test: (p: string) => /[a-z]/.test(p) },
  { label: "one number (0-9)", test: (p: string) => /\d/.test(p) },
  { label: "one special character (@ # $ !)", test: (p: string) => /[^A-Za-z0-9\s]/.test(p) },
];

function PasswordCard() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [errors, setErrors] = useState<{ currentPassword?: string; newPassword?: string; again?: string }>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  const handleSave = async () => {
    if (saving) return;
    setDone(false);
    setFormError("");

    const errs: typeof errors = {};
    if (!current) errs.currentPassword = "Enter your current password";
    const missing = RULES.filter((r) => !r.test(next)).map((r) => r.label);
    if (missing.length) errs.newPassword = `Password needs: ${missing.join(", ")}`;
    if (next && again !== next) errs.again = "The two passwords do not match";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setSaving(true);
    const res = await changeAdminPassword(current, next);
    setSaving(false);

    if (!res.ok) {
      setErrors({ currentPassword: res.fields?.currentPassword, newPassword: res.fields?.newPassword });
      setFormError(res.error);
      return;
    }
    // Naya token data/admin.ts ne save kar liya, admin login hi rehta hai
    setCurrent("");
    setNext("");
    setAgain("");
    setErrors({});
    setDone(true);
  };

  return (
    <section className="mt-6 max-w-xl rounded-2xl border border-green-100 bg-white p-6 shadow-sm">
      <h3 className="font-bold text-green-950">Change password</h3>
      <p className="mt-1 text-sm text-green-900/70">Other devices where you are logged in will be logged out.</p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSave();
        }}
        className="mt-4 space-y-4"
      >
        <TextField
          label="Current password"
          type="password"
          value={current}
          onChange={(v) => {
            setCurrent(v);
            setErrors((e) => ({ ...e, currentPassword: undefined }));
          }}
          error={errors.currentPassword}
        />
        <TextField
          label="New password"
          type="password"
          value={next}
          onChange={(v) => {
            setNext(v);
            setErrors((e) => ({ ...e, newPassword: undefined }));
          }}
          error={errors.newPassword}
          hint="8+ characters with a capital letter, a small letter, a number and a special character"
        />
        <TextField
          label="New password again"
          type="password"
          value={again}
          onChange={(v) => {
            setAgain(v);
            setErrors((e) => ({ ...e, again: undefined }));
          }}
          error={errors.again}
        />

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={saving} className={btnPrimary}>
            {saving ? "Saving..." : "Change password"}
          </button>
          {formError && (
            <p role="alert" className="text-xs font-medium text-red-600">
              {formError}
            </p>
          )}
          {done && (
            <p role="status" className="text-sm font-semibold text-green-700">
              Password changed.
            </p>
          )}
        </div>
      </form>
    </section>
  );
}

export default function SettingsAdmin() {
  return (
    <>
      <PageHeader title="Settings" subtitle="Shipping charges for the website, and your own admin password." />
      <ShippingCard />
      <PasswordCard />
    </>
  );
}