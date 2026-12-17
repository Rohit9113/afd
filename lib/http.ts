/**
 * FILE PATH: lib/http.ts
 *
 * Small helpers so every API route answers in the same shape:
 *   success: { ok: true, ...data }
 *   failure: { ok: false, error: "message" }
 */
import { ServiceError } from "./db";

// Responses can contain tokens, so browsers and proxies must never store them.
function noStore(headers?: HeadersInit): Headers {
  const h = new Headers(headers);
  h.set("Cache-Control", "no-store");
  return h;
}

export function ok(data: Record<string, unknown> = {}, status = 200) {
  return Response.json({ ok: true, ...data }, { status, headers: noStore() });
}

export function fail(error: string, status = 400, extra: Record<string, unknown> = {}, headers?: HeadersInit) {
  return Response.json({ ok: false, error, ...extra }, { status, headers: noStore(headers) });
}

export const unauthorized = () => fail("Please log in first", 401);

const MAX_BODY_CHARS = 10_000; // login/signup bodies are tiny; anything bigger is abuse

/** Reads the JSON body. Returns null if it is missing, too big, or not a JSON object. */
export async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  try {
    if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_CHARS) return null;
    const text = await request.text();
    if (text.length > MAX_BODY_CHARS) return null;
    const body: unknown = JSON.parse(text);
    return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** A string from the body, or "" if it is anything else. */
export const str = (value: unknown): string => (typeof value === "string" ? value : "");

export function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0].trim() || request.headers.get("x-real-ip") || "local";
}

export function tooManyRequests(retryAfterSeconds: number) {
  const minutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
  return fail(`Too many attempts. Please try again in ${minutes} minute${minutes > 1 ? "s" : ""}.`, 429, {}, {
    "Retry-After": String(retryAfterSeconds),
  });
}

/** MongoDB duplicate key error (an email or phone that is already used). */
export const isDuplicateKeyError = (err: unknown) =>
  typeof err === "object" && err !== null && (err as { code?: number }).code === 11000;

// Mongo errors that mean "the database cannot be reached right now"
const DB_DOWN = /^(MongoServerSelectionError|MongooseServerSelectionError|MongoNetworkError|MongoNetworkTimeoutError|MongoNotConnectedError|MongoTopologyClosedError)$/;

const isDatabaseDown = (err: unknown) =>
  err instanceof Error && (DB_DOWN.test(err.name) || /before initial connection is complete/i.test(err.message));

/** Use in every route's catch block. Details go to the server log, never to the browser. */
export function serverError(err: unknown) {
  console.error(err);
  if (err instanceof ServiceError || isDatabaseDown(err)) {
    return fail("Service is temporarily unavailable. Please try again.", 503);
  }
  return fail("Something went wrong. Please try again.", 500);
}