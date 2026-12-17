/**
 * FILE PATH: models/ExperienceCard.ts
 *
 * Cards of "The Brand Experience" section on the home page.
 */
import mongoose, { type InferSchemaType, type Model } from "mongoose";

const experienceSchema = new mongoose.Schema(
  {
    emoji: { type: String, required: true, trim: true, maxlength: 16 },
    title: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    text: { type: String, required: true, trim: true, minlength: 2, maxlength: 400 },
    order: { type: Number, default: 0, index: true }, // smaller number shows first
  },
  { timestamps: true }
);

export type ExperienceData = InferSchemaType<typeof experienceSchema>;

const ExperienceCard =
  (mongoose.models.ExperienceCard as Model<ExperienceData>) ||
  mongoose.model<ExperienceData>("ExperienceCard", experienceSchema);

export default ExperienceCard;