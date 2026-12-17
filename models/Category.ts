/**
 * FILE PATH: models/Category.ts
 *
 * Product types (Ghee, Oil, Atta...). They show as the round icons on the home page.
 */
import mongoose, { type InferSchemaType, type Model } from "mongoose";

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 80 }, // used in /collections/<slug>
    emoji: { type: String, required: true, trim: true, maxlength: 16 }, // shown when there is no photo
    image: { type: String, trim: true, maxlength: 500 }, // photo URL (optional)
    href: { type: String, required: true, trim: true, maxlength: 200 }, // where a click goes, e.g. /collections/ghee
  },
  { timestamps: true }
);

export type CategoryData = InferSchemaType<typeof categorySchema>;

const Category =
  (mongoose.models.Category as Model<CategoryData>) || mongoose.model<CategoryData>("Category", categorySchema);

export default Category;