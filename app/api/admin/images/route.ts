/**
 * FILE PATH: app/api/admin/images/route.ts
 * Auth:      header "Authorization: Bearer <admin token>" (required)
 *
 * POST /api/admin/images   -> upload one photo
 * Body:  multipart/form-data with one file field named "file" (png, jpg, webp or gif, up to 2 MB)
 * Reply: { ok, message, image: { id, url, ... } }  -> save image.url in the product / product type
 */
import { connectDB } from "@/lib/db";
import { fail, ok, serverError } from "@/lib/http";
import { MAX_IMAGE_BYTES, serializeImage, sniffImageType } from "@/lib/images";
import { getCurrentAdmin } from "@/lib/session";
import Image from "@/models/Image";

export async function POST(request: Request) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return fail("No admin is logged in. Please log in.", 401, { loggedIn: false });

    // Refuse huge uploads before reading them (the form adds a little on top of the file itself)
    const declared = Number(request.headers.get("content-length") ?? 0);
    if (declared > MAX_IMAGE_BYTES + 100_000) return fail("Photo is too large (maximum 2 MB)", 413);
    if (!/^multipart\/form-data/i.test(request.headers.get("content-type") ?? "")) {
      return fail("Send the photo as multipart/form-data with a file field named \"file\"");
    }

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return fail("Invalid upload");
    }
    const file = form.get("file");
    if (!(file instanceof File)) return fail("Choose a photo to upload (field name: file)", 400, { fields: { file: "Choose a photo" } });
    if (file.size === 0) return fail("The photo is empty", 400, { fields: { file: "The photo is empty" } });
    if (file.size > MAX_IMAGE_BYTES) return fail("Photo is too large (maximum 2 MB)", 413, { fields: { file: "Maximum 2 MB" } });

    const bytes = new Uint8Array(await file.arrayBuffer());
    const contentType = sniffImageType(bytes);
    if (!contentType) {
      return fail("Only PNG, JPG, WebP or GIF photos are allowed", 400, { fields: { file: "Only PNG, JPG, WebP or GIF" } });
    }

    await connectDB();
    const image = await Image.create({
      data: Buffer.from(bytes),
      contentType,
      size: bytes.length,
      originalName: file.name.replace(/[^\w.\- ]+/g, "").slice(0, 120),
    });
    return ok({ message: "Photo uploaded", image: serializeImage(image) }, 201);
  } catch (err) {
    return serverError(err);
  }
}