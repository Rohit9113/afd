/**
 * FILE PATH: app/api/health/route.ts
 * URL:       GET /api/health
 *
 * Checks that the API and MongoDB are working.
 *   200 -> { ok: true }     503 -> { ok: false } (the database is not reachable)
 */
import { connection } from "next/server";
import { pingDB } from "@/lib/db";

export async function GET() {
  await connection(); // run on every request, never at build time (Next.js 16 Cache Components)
  const time = new Date().toISOString();

  try {
    const db = await pingDB();
    return Response.json({ ok: true, server: "running", database: { status: "connected", ...db }, time });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return Response.json(
      {
        ok: false,
        server: "running",
        // The real reason is shown in development only
        database: { status: "disconnected", error: process.env.NODE_ENV === "production" ? "Database unavailable" : message },
        time,
      },
      { status: 503 }
    );
  }
}