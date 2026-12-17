"use client";

/**
 * FILE PATH: components/admin/ManagersAdmin.tsx
 * Page: /admin/managers  (sirf SuperAdmin)
 *
 * Real API: GET / POST /api/admin/managers, DELETE /api/admin/managers/:id
 * Manager ko 403 milta hai, isliye Manager ke liye API bulayi hi nahi jaati.
 */
import { useEffect, useState } from "react";
import { HiOutlinePlus, HiOutlineTrash } from "react-icons/hi2";
import { adminApi } from "@/data/admin";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { ConfirmDialog, EmptyState, Modal, PageHeader, Pager, TextField, btnGhost, btnPrimary, iconBtn } from "./ui";
import { pageInfo } from "./paging";

const LIMIT = 20;

type Manager = {
  id: string;
  name: string;
  email: string;
  role: string;
  active: boolean;
  lastLoginAt: string | null;
  createdAt: string | null;
};

type Result = { key: string; managers: Manager[]; total: number | null; hasNext: boolean; error: string };

const fmtDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "";

// Server ke jaise hi password rules (lib/validate.ts)
const RULES = [
  { label: "at least 8 characters", test: (p: string) => p.length >= 8 },
  { label: "one capital letter (A-Z)", test: (p: string) => /[A-Z]/.test(p) },
  { label: "one small letter (a-z)", test: (p: string) => /[a-z]/.test(p) },
  { label: "one number (0-9)", test: (p: string) => /\d/.test(p) },
  { label: "one special character (@ # $ !)", test: (p: string) => /[^A-Za-z0-9\s]/.test(p) },
];

type Draft = { name: string; email: string; password: string };
type Errors = Partial<Record<keyof Draft, string>>;
const BLANK: Draft = { name: "", email: "", password: "" };

function validate(d: Draft): Errors {
  const e: Errors = {};
  if (d.name.trim().length < 2 || d.name.trim().length > 60) e.name = "Enter the name (2 to 60 characters)";
  if (!/^\S+@\S+\.\S+$/.test(d.email.trim())) e.email = "Enter a valid email address";
  const missing = RULES.filter((r) => !r.test(d.password)).map((r) => r.label);
  if (missing.length) e.password = `Password needs: ${missing.join(", ")}`;
  return e;
}

/* ---------- Pehle role check ---------- */
export default function ManagersAdmin() {
  const { admin, ready, isSuperAdmin } = useAdminAuth();

  if (!ready || !admin) return null; // AdminShell abhi spinner dikha raha hai / login par bhej raha hai

  if (!isSuperAdmin) {
    return (
      <>
        <PageHeader title="Managers" />
        <EmptyState emoji="🔒" text="Only the SuperAdmin can add or remove managers." />
      </>
    );
  }
  return <ManagersList />;
}

function ManagersList() {
  const [page, setPage] = useState(1);
  const [qInput, setQInput] = useState("");
  const [q, setQ] = useState("");
  const [tick, setTick] = useState(0);
  const [result, setResult] = useState<Result | null>(null);

  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<Draft>(BLANK);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<Manager | null>(null);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");

  const qs = new URLSearchParams({ page: String(page), limit: String(LIMIT), ...(q ? { q } : {}) }).toString();
  const key = `${qs}|${tick}`;
  const loading = result?.key !== key;
  const managers = result?.managers ?? [];
  const reload = () => setTick((t) => t + 1);

  /* ----- list ----- */
  useEffect(() => {
    let cancelled = false;
    void adminApi<{ managers: Manager[]; totalManagers?: number; pagination?: unknown }>(`/api/admin/managers?${qs}`).then((res) => {
      if (cancelled) return;
      if (res.ok) {
        const list = Array.isArray(res.data.managers) ? res.data.managers : [];
        const info = pageInfo(res.data.pagination, list.length, page, LIMIT);
        setResult({
          key,
          managers: list,
          total: typeof res.data.totalManagers === "number" ? res.data.totalManagers : info.total,
          hasNext: info.hasNext,
          error: "",
        });
      } else {
        setResult((prev) => ({ key, managers: prev?.managers ?? [], total: prev?.total ?? null, hasNext: false, error: res.error }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [key, qs, page]);

  /* ----- search: 350ms ruk kar ----- */
  useEffect(() => {
    const t = setTimeout(() => {
      const next = qInput.trim();
      setQ((prev) => {
        if (prev === next) return prev;
        setPage(1);
        return next;
      });
    }, 350);
    return () => clearTimeout(t);
  }, [qInput]);

  /* ----- add ----- */
  const openAdd = () => {
    setDraft(BLANK);
    setErrors({});
    setFormError("");
    setAdding(true);
  };
  const close = () => {
    if (!saving) setAdding(false);
  };
  const setField = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setDraft((d) => ({ ...d, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const handleSave = async () => {
    if (saving) return;
    const errs = validate(draft);
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }
    setSaving(true);
    setFormError("");
    const res = await adminApi("/api/admin/managers", {
      method: "POST",
      body: { name: draft.name.trim(), email: draft.email.trim(), password: draft.password },
    });
    setSaving(false);

    if (!res.ok) {
      if (res.data?.fields) setErrors(res.data.fields as Errors); // jaise "email already used"
      setFormError(res.error);
      return;
    }
    setAdding(false);
    setNotice(`Manager ${draft.name.trim()} added. Share the email and password with them privately.`);
    setActionError("");
    setPage(1);
    reload();
  };

  /* ----- delete ----- */
  const handleDelete = async () => {
    if (!deleting) return;
    const target = deleting;
    setDeleting(null);
    setActionError("");
    setNotice("");
    const res = await adminApi(`/api/admin/managers/${target.id}`, { method: "DELETE" });
    if (!res.ok) {
      setActionError(res.error);
      return;
    }
    if (managers.length === 1 && page > 1) setPage((p) => p - 1);
    else reload();
  };

  return (
    <>
      <PageHeader
        title="Managers"
        subtitle="Managers can run the store (products, orders, customers...) but cannot add or remove other managers."
        action={
          <button onClick={openAdd} className={btnPrimary}>
            <HiOutlinePlus size={18} />
            Add manager
          </button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input
          value={qInput}
          onChange={(e) => setQInput(e.target.value)}
          placeholder="Search name or email..."
          aria-label="Search managers"
          className="w-full max-w-sm rounded-xl border border-green-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-green-700 focus:ring-4 focus:ring-green-700/10"
        />
        {result?.total != null && (
          <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-900">
            {result.total} manager{result.total === 1 ? "" : "s"}
          </span>
        )}
      </div>

      {notice && (
        <p role="status" className="mb-3 rounded-xl bg-green-50 px-4 py-3 text-sm font-medium text-green-800">
          {notice}
        </p>
      )}
      {actionError && (
        <p role="alert" className="mb-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {actionError}
        </p>
      )}

      {result === null ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading managers">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="h-20 animate-pulse rounded-2xl border border-green-100 bg-white" />
          ))}
        </div>
      ) : result.error && managers.length === 0 ? (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="text-sm font-semibold text-red-700">{result.error}</p>
          <button onClick={reload} className={`${btnGhost} mt-4`}>
            Try again
          </button>
        </div>
      ) : managers.length === 0 ? (
        <EmptyState emoji="🧑‍💼" text={q ? "No manager matches your search." : "No managers yet. Add your first one."} />
      ) : (
        <>
          <ul className={`space-y-3 transition-opacity ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
            {managers.map((m) => (
              <li key={m.id} className="flex items-center gap-4 rounded-2xl border border-green-100 bg-white p-4 shadow-sm">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-green-600 to-emerald-400 text-sm font-bold text-white">
                  {m.name.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-green-950">
                    <span className="truncate">{m.name}</span>
                    <span className="rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-green-800">{m.role}</span>
                    {!m.active && <span className="rounded-full bg-gray-200 px-2 py-0.5 text-[10px] font-bold text-gray-700">DISABLED</span>}
                  </p>
                  <p className="truncate text-xs text-green-900/70">{m.email}</p>
                  <p className="text-[11px] text-green-900/60">
                    {m.lastLoginAt ? `Last login ${fmtDate(m.lastLoginAt)}` : "Never logged in"} · Added {fmtDate(m.createdAt)}
                  </p>
                </div>
                <button onClick={() => setDeleting(m)} aria-label={`Remove ${m.name}`} className={`${iconBtn} hover:bg-red-50 hover:text-red-600`}>
                  <HiOutlineTrash size={19} />
                </button>
              </li>
            ))}
          </ul>
          <Pager page={page} hasNext={result.hasNext} busy={loading} onPage={setPage} />
        </>
      )}

      {/* ---------- Add manager ---------- */}
      <Modal
        open={adding}
        title="Add manager"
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
            <button onClick={() => void handleSave()} disabled={saving} className={btnPrimary}>
              {saving ? "Adding..." : "Add manager"}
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
          <TextField label="Name" required value={draft.name} onChange={(v) => setField("name", v)} error={errors.name} placeholder="e.g. Priya Sharma" />
          <TextField label="Email" required type="email" inputMode="email" value={draft.email} onChange={(v) => setField("email", v)} error={errors.email} placeholder="manager@yourbrand.com" hint="They log in at /admin/login with this email" />
          <TextField
            label="Password"
            required
            type="password"
            value={draft.password}
            onChange={(v) => setField("password", v)}
            error={errors.password}
            hint="8+ characters with a capital letter, a small letter, a number and a special character"
          />
          <button type="submit" hidden />
        </form>
      </Modal>

      {/* ---------- Remove ---------- */}
      <ConfirmDialog
        open={deleting !== null}
        title="Remove manager?"
        message={`${deleting?.name ?? ""} (${deleting?.email ?? ""}) will lose access to the admin panel at once. This cannot be undone.`}
        confirmLabel="Remove"
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}