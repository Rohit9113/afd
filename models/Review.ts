/**
 * FILE PATH: models/Review.ts
 *
 * Reviews shown in "Loved By Our Customers" on the home page.
 */
import mongoose, { type InferSchemaType, type Model } from "mongoose";

const reviewSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 }, // headline
    text: { type: String, required: true, trim: true, minlength: 2, maxlength: 1000 },
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 60 }, // customer name
    product: { type: String, required: true, trim: true, minlength: 1, maxlength: 120 }, // product bought
    order: { type: Number, default: 0, index: true }, // smaller number shows first
  },
  { timestamps: true }
);

export type ReviewData = InferSchemaType<typeof reviewSchema>;

const Review = (mongoose.models.Review as Model<ReviewData>) || mongoose.model<ReviewData>("Review", reviewSchema);

export default Review;