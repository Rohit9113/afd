/**
 * FILE PATH: lib/images.ts
 *
 * Checks an uploaded picture. The type is decided from the first bytes of the file,
 * never from the file name or the type the browser says (both can be faked).
 * SVG is not allowed: an SVG can carry scripts.
 */
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB per photo

export type ImageType = "image/png" | "image/jpeg" | "image/webp" | "image/gif";

export function sniffImageType(b: Uint8Array): ImageType | null {
  const is = (offset: number, bytes: number[]) => bytes.every((v, i) => b[offset + i] === v);
  if (b.length < 12) return null;
  if (is(0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (is(0, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (is(0, [0x47, 0x49, 0x46, 0x38]) && (b[4] === 0x37 || b[4] === 0x39) && b[5] === 0x61) return "image/gif";
  if (is(0, [0x52, 0x49, 0x46, 0x46]) && is(8, [0x57, 0x45, 0x42, 0x50])) return "image/webp";
  return null;
}

/** The link the frontend saves in product.image / category.image */
export const imageUrl = (id: unknown) => `/api/images/${String(id)}`;

type RawImage = { _id: unknown; contentType: string; size: number; originalName?: string | null; createdAt?: Date };

export function serializeImage(i: RawImage) {
  return {
    id: String(i._id),
    url: imageUrl(i._id), // save this in the product / product type "image" field
    contentType: i.contentType,
    size: i.size,
    originalName: i.originalName ?? "",
    createdAt: i.createdAt ?? null,
  };
}