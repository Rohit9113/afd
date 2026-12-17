/**
 * FILE PATH: models/Product.ts
 *
 * Products sold on the website.
 */
import mongoose, { type InferSchemaType, type Model } from "mongoose";
import { COLOR_VALUES } from "@/lib/constants";

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 150 },
    size: { type: String, required: true, trim: true, maxlength: 40 }, // "500g", "1000 ML"
    price: { type: Number, required: true, min: 0.01 },
    oldPrice: { type: Number, min: 0.01 }, // struck-through price (optional)
    stock: { type: Number, required: true, min: 0, default: 0, validate: Number.isInteger }, // items left
    category: { type: mongoose.Schema.Types.ObjectId, ref: "Category", default: null, index: true }, // null = Uncategorised
    badge: { type: String, trim: true, maxlength: 40 }, // "🔥 Best Seller"
    rating: { type: Number, min: 0, max: 5, default: 4.5 },
    emoji: { type: String, required: true, trim: true, maxlength: 16 }, // shown when there is no photo
    color: { type: String, enum: COLOR_VALUES, default: COLOR_VALUES[0] }, // card background
    image: { type: String, trim: true, maxlength: 500 }, // photo URL (optional)
    active: { type: Boolean, default: true, index: true }, // false = hidden on the website
  },
  { timestamps: true }
);

export type ProductData = InferSchemaType<typeof productSchema>;

const Product =
  (mongoose.models.Product as Model<ProductData>) || mongoose.model<ProductData>("Product", productSchema);

export default Product;