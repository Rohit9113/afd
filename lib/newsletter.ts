/**
 * FILE PATH: lib/newsletter.ts
 *
 * Shared by the admin newsletter APIs: the JSON shape of a subscriber, the search filter,
 * and the CSV writer.
 */
export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Search text (up to 60 characters) -> MongoDB filter on the email */
export function searchFilter(q: string): Record<string, unknown> {
  return q ? { email: { $regex: escapeRegex(q.toLowerCase()) } } : {};
}

type RawSubscriber = { _id: unknown; email: string; createdAt?: Date };

export const serializeSubscriber = (s: RawSubscriber) => ({
  id: String(s._id),
  email: s.email,
  subscribedAt: s.createdAt ?? null,
});

/**
 * One CSV cell. Quotes are doubled and the cell is wrapped in quotes when needed.
 * A cell that starts with = + - @ (or a tab / return) would run as a FORMULA when opened in Excel,
 * so a ' is put in front of it.
 */
export function csvCell(value: string): string {
  let v = value;
  if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`;
  return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export function subscribersCsv(rows: RawSubscriber[]): string {
  const lines = ["email,subscribed_at", ...rows.map((r) => `${csvCell(r.email)},${r.createdAt ? r.createdAt.toISOString() : ""}`)];
  return lines.join("\r\n") + "\r\n";
}