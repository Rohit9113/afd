/**
 * FILE PATH: models/Image.ts
 *
 * Uploaded photos (product, product type, banners...). The picture itself is kept in MongoDB,
 * so it works the same on a laptop, a VPS or Atlas, with no upload folder to back up.
 */
import mongoose, { type InferSchemaType, type Model } from "mongoose";

const imageSchema = new mongoose.Schema(
  {
    data: { type: Buffer, required: true, select: false }, // the file bytes (only loaded when serving)
    contentType: { type: String, required: true, enum: ["image/png", "image/jpeg", "image/webp", "image/gif"] },
    size: { type: Number, required: true, min: 1 }, // bytes
    originalName: { type: String, trim: true, maxlength: 120, default: "" },
  },
  { timestamps: true }
);

export type ImageData = InferSchemaType<typeof imageSchema>;

const Image = (mongoose.models.Image as Model<ImageData>) || mongoose.model<ImageData>("Image", imageSchema);

export default Image;