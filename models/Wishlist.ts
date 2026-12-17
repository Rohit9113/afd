/**
 * FILE PATH: models/Wishlist.ts
 *
 * One row = one product a customer saved (the heart button). Belongs to ONE customer.
 */
import mongoose, { type InferSchemaType, type Model } from "mongoose";

const wishlistSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// A product can be saved only once per customer (also safe when two taps arrive together)
wishlistSchema.index({ user: 1, product: 1 }, { unique: true });

export type WishlistData = InferSchemaType<typeof wishlistSchema>;

const Wishlist = (mongoose.models.Wishlist as Model<WishlistData>) || mongoose.model<WishlistData>("Wishlist", wishlistSchema);

export default Wishlist;