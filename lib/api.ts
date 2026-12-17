/**
 * FILE PATH: lib/api.ts
 */

const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? "").trim().replace(/\/+$/, "");

/** "/api/products" -> "https://api.yourbrand.com/api/products" (or unchanged when NEXT_PUBLIC_API_URL is empty) */
export function apiUrl(path: string): string {
  return /^https?:\/\//i.test(path) ? path : `${API_BASE}${path}`;
}

/**
 * A picture link saved by the server ("/api/images/<id>") -> a link the browser can open.
 * Links that are not ours (a full https:// address, or a file in /public like "/images/x.png") stay as they are.
 */
export function assetUrl(src: string | undefined | null): string | undefined {
  if (!src) return undefined;
  return src.startsWith("/api/") ? apiUrl(src) : src;
}

export type ApiResult<T = Record<string, unknown>> =
  | { ok: true; status: number; data: T & { ok: true }; error: "" }
  | { ok: false; status: number; data: (Record<string, unknown> & { fields?: Record<string, string> }) | null; error: string };

type Options = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  token?: string;
};

export async function callApi<T = Record<string, unknown>>(path: string, { method = "GET", body, token }: Options = {}): Promise<ApiResult<T>> {
  try {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(apiUrl(path), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
    const data = (await res.json().catch(() => null)) as (Record<string, unknown> & { ok?: boolean; error?: string }) | null;

    if (!res.ok || !data || data.ok !== true) {
      return { ok: false, status: res.status, data, error: typeof data?.error === "string" ? data.error : "Something went wrong. Please try again." };
    }
    return { ok: true, status: res.status, data: data as T & { ok: true }, error: "" };
  } catch {
    // No internet, or the server is down
    return { ok: false, status: 0, data: null, error: "Could not reach the server. Check your internet and try again." };
  }
}