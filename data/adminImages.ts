// FILE PATH: data/adminImages.ts

import { apiUrl } from "@/lib/api";
import { clearAdminLocalSession, getAdminSession } from "@/data/admin";

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // server ki limit: 2 MB
export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];

export type UploadResult = { ok: true; url: string; id: string } | { ok: false; error: string };

/**
 * POST /api/admin/images (multipart, field "file").
 * Success par `url` milta hai ("/api/images/<id>"), wahi product / product type ke "image" me save karna hai.
 */
export async function uploadAdminImage(file: File): Promise<UploadResult> {
  if (!IMAGE_TYPES.includes(file.type)) return { ok: false, error: "Choose a PNG, JPG, WEBP or GIF photo" };
  if (file.size > MAX_IMAGE_BYTES) return { ok: false, error: "This photo is bigger than 2 MB. Choose a smaller one." };

  const token = getAdminSession()?.token;
  if (!token) return { ok: false, error: "Your login has expired. Please log in again." };

  try {
    const form = new FormData();
    form.append("file", file); // Content-Type khud browser lagata hai (boundary ke saath)
    const res = await fetch(apiUrl("/api/admin/images"), {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: form,
      cache: "no-store",
    });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string; image?: { id?: string; url?: string } } | null;

    if (!res.ok || !data?.ok) {
      if (res.status === 401 && getAdminSession()?.token === token) clearAdminLocalSession();
      return { ok: false, error: typeof data?.error === "string" ? data.error : "Upload failed. Please try again." };
    }
    const url = data.image?.url;
    if (typeof url !== "string" || !url) return { ok: false, error: "Upload failed. Please try again." };
    return { ok: true, url, id: String(data.image?.id ?? "") };
  } catch {
    return { ok: false, error: "Could not reach the server. Check your internet and try again." };
  }
}