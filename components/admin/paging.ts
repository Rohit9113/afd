/**
 * FILE PATH: components/admin/paging.ts
 *
 * Server ke "pagination" jawab se total aur "agla page hai ya nahi" nikalta hai.
 * Field ke naam jo bhi mile (total / totalPages / hasNext ...) wahi padhta hai.
 */
export function pageInfo(raw: unknown, count: number, page: number, limit: number) {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  const total = n(r.total) ?? n(r.totalItems) ?? n(r.count);
  const pages = n(r.totalPages) ?? n(r.pages);
  const hasNext =
    typeof r.hasNext === "boolean" ? r.hasNext : pages !== null ? page < pages : total !== null ? page * limit < total : count === limit;
  return { total, hasNext };
}