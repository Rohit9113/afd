"use client";

/**
 * FILE PATH: components/admin/NewsletterAdmin.tsx
 * Page: /admin/newsletter
 * Website ke footer me jo emails "Join" se aate hain wo yahan dikhte hain.
 *
 * Real API: GET /api/admin/newsletter, DELETE /api/admin/newsletter/:id,
 *           GET /api/admin/newsletter/export (CSV file)
 */
import { useEffect, useState } from "react";
import { HiOutlineArrowDownTray, HiOutlineTrash } from "react-icons/hi2";
import { adminApi, clearAdminLocalSession, getAdminSession } from "@/data/admin";
import { apiUrl } from "@/lib/api";
import { ConfirmDialog, EmptyState, PageHeader, Pager, btnGhost, iconBtn } from "./ui";
import { pageInfo } from "./paging";

const LIMIT = 50;

type Subscriber = { id: string; email: string; subscribedAt: string | null };
type Filters = { q: string; sort: "newest" | "oldest"; page: number };
type Result = { key: string; subscribers: Subscriber[]; matching: number | null; all: number | null; hasNext: boolean; error: string };

const fmtDate = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })
    : "";

export default function NewsletterAdmin() {
  const [filters, setFilters] = useState<Filters>({ q: "", sort: "newest", page: 1 });
  const [qInput, setQInput] = useState("");
  const [tick, setTick] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [deleting, setDeleting] = useState<Subscriber | null>(null);
  const [actionError, setActionError] = useState("");
  const [exporting, setExporting] = useState(false);

  const qs = new URLSearchParams({ sort: filters.sort, page: String(filters.page), limit: String(LIMIT), ...(filters.q ? { q: filters.q } : {}) }).toString();
  const key = `${qs}|${tick}`;
  const loading = result?.key !== key;
  const items = result?.subscribers ?? [];
  const reload = () => setTick((t) => t + 1);

  /* ----- list (server se) ----- */
  useEffect(() => {
    let cancelled = false;
    const page = filters.page;
    void adminApi<{ subscribers: Subscriber[]; totalSubscribers?: number; pagination?: unknown }>(`/api/admin/newsletter?${qs}`).then((res) => {
      if (cancelled) return;
      if (res.ok) {
        const list = Array.isArray(res.data.subscribers) ? res.data.subscribers : [];
        const info = pageInfo(res.data.pagination, list.length, page, LIMIT);
        setResult({
          key,
          subscribers: list,
          matching: info.total,
          all: typeof res.data.totalSubscribers === "number" ? res.data.totalSubscribers : info.total,
          hasNext: info.hasNext,
          error: "",
        });
      } else {
        setResult((prev) => ({ key, subscribers: prev?.subscribers ?? [], matching: prev?.matching ?? null, all: prev?.all ?? null, hasNext: false, error: res.error }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [key, qs, filters.page]);

  /* ----- search: 350ms ruk kar ----- */
  useEffect(() => {
    const t = setTimeout(() => {
      const q = qInput.trim();
      setFilters((f) => (f.q === q ? f : { ...f, q, page: 1 }));
    }, 350);
    return () => clearTimeout(t);
  }, [qInput]);

  /* ----- delete ----- */
  const handleDelete = async () => {
    if (!deleting) return;
    const target = deleting;
    setDeleting(null);
    setActionError("");
    const res = await adminApi(`/api/admin/newsletter/${target.id}`, { method: "DELETE" });
    if (!res.ok) {
      setActionError(res.error);
      return;
    }
    if (items.length === 1 && filters.page > 1) setFilters((f) => ({ ...f, page: f.page - 1 }));
    else reload();
  };

  /* ----- CSV export: token ke saath fetch, phir file download ----- */
  const exportCsv = async () => {
    const token = getAdminSession()?.token;
    if (!token) {
      setActionError("Your login has expired. Please log in again.");
      return;
    }
    setExporting(true);
    setActionError("");
    try {
      const res = await fetch(apiUrl(`/api/admin/newsletter/export${filters.q ? `?q=${encodeURIComponent(filters.q)}` : ""}`), {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (!res.ok) {
        if (res.status === 401 && getAdminSession()?.token === token) clearAdminLocalSession();
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        setActionError(data?.error ?? "Could not export. Please try again.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "newsletter-subscribers.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setActionError("Could not reach the server. Check your internet and try again.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Newsletter"
        subtitle="People who joined from the website footer."
        action={
          <button onClick={() => void exportCsv()} disabled={exporting || (result?.all ?? 0) === 0} className={btnGhost}>
            <HiOutlineArrowDownTray size={18} />
            {exporting ? "Preparing..." : "Export CSV"}
          </button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input
          value={qInput}
          onChange={(e) => setQInput(e.target.value)}
          placeholder="Search email..."
          aria-label="Search subscribers"
          className="w-full max-w-sm rounded-xl border border-green-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-green-700 focus:ring-4 focus:ring-green-700/10"
        />
        <select
          value={filters.sort}
          onChange={(e) => setFilters((f) => ({ ...f, sort: e.target.value as Filters["sort"], page: 1 }))}
          aria-label="Sort subscribers"
          className="rounded-xl border border-green-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-green-700 focus:ring-4 focus:ring-green-700/10"
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </select>
        {result?.all != null && (
          <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-900">
            {filters.q && result.matching != null ? `${result.matching} of ${result.all}` : result.all} subscriber{result.all === 1 ? "" : "s"}
          </span>
        )}
      </div>

      {actionError && (
        <p role="alert" className="mb-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {actionError}
        </p>
      )}

      {result === null ? (
        <div className="space-y-2" aria-busy="true" aria-label="Loading subscribers">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl border border-green-100 bg-white" />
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
        <EmptyState emoji="✉️" text={filters.q ? "No email matches your search." : "No subscribers yet."} />
      ) : (
        <>
          <ul className={`divide-y divide-green-100 overflow-hidden rounded-2xl border border-green-100 bg-white shadow-sm transition-opacity ${loading ? "opacity-60" : ""}`}>
            {items.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-green-950">{s.email}</p>
                  <p className="text-xs text-green-900/60">{fmtDate(s.subscribedAt)}</p>
                </div>
                <button onClick={() => setDeleting(s)} aria-label={`Remove ${s.email}`} className={`${iconBtn} hover:bg-red-50 hover:text-red-600`}>
                  <HiOutlineTrash size={19} />
                </button>
              </li>
            ))}
          </ul>
          <Pager page={filters.page} hasNext={result.hasNext} busy={loading} onPage={(page) => setFilters((f) => ({ ...f, page }))} />
        </>
      )}

      <ConfirmDialog
        open={deleting !== null}
        title="Remove subscriber?"
        message={`${deleting?.email ?? ""} will be removed from the newsletter list.`}
        confirmLabel="Remove"
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}