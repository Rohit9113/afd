/**
 * FILE PATH: app/api/images/[id]/route.ts
 * Public (no login): this is the link shown in <img src="...">.
 *
 * GET /api/images/:id  -> the photo itself
 */
import { connection } from "next/server";
import { connectDB } from "@/lib/db";
import { isObjectId } from "@/lib/validate";
import Image from "@/models/Image";

type Ctx = { params: Promise<{ id: string }> };

const missing = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

export async function GET(_request: Request, { params }: Ctx) {
  await connection();
  try {
    const { id } = await params;
    if (!isObjectId(id)) return missing();

    await connectDB();
    const image = await Image.findById(id).select("+data contentType size");
    if (!image) return missing();

    return new Response(new Uint8Array(image.data), {
      headers: {
        "Content-Type": image.contentType,
        "Content-Length": String(image.size),
        // A photo never changes once uploaded (a new upload gets a new id), so it can be cached for a year
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch (err) {
    console.error(err);
    return new Response("Service unavailable", { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}