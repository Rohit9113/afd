/**
 * FILE PATH: models/SitePage.ts
 *
 * Website ke editable pages (abhi sirf "about"). Har page ka ek hi document hota hai (key se).
 * Jab tak admin pehli baar save na kare, lib/pages.ts ka default text use hota hai.
 */
import mongoose, { type InferSchemaType, type Model } from "mongoose";

const valueSchema = new mongoose.Schema(
  {
    emoji: { type: String, default: "", maxlength: 8 },
    title: { type: String, required: true, maxlength: 60 },
    text: { type: String, required: true, maxlength: 300 },
  },
  { _id: false }
);

const sitePageSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true }, // "about"
    title: { type: String, required: true, maxlength: 80 },
    story: { type: String, default: "", maxlength: 4000 }, // paragraphs ke beech khaali line
    values: { type: [valueSchema], default: [] },
  },
  { timestamps: true }
);

export type SitePageData = InferSchemaType<typeof sitePageSchema>;

const SitePage = (mongoose.models.SitePage as Model<SitePageData>) || mongoose.model<SitePageData>("SitePage", sitePageSchema);

export default SitePage;