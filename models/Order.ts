/**
 * FILE PATH: models/Order.ts
 *
 * Customer orders. Name, price and address are COPIED into the order when it is placed,
 * so later changes to a product or to the customer never change an old order.
 */
import mongoose, { type InferSchemaType, type Model } from "mongoose";
import { ORDER_STATUSES, PAYMENT_METHODS } from "@/lib/orderStatus";

const itemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", default: null }, // null if the product was deleted later
    name: { type: String, required: true, trim: true, maxlength: 150 },
    size: { type: String, trim: true, maxlength: 40, default: "" },
    price: { type: Number, required: true, min: 0 },
    qty: { type: Number, required: true, min: 1, max: 100, validate: Number.isInteger },
    emoji: { type: String, trim: true, maxlength: 16, default: "" },
    color: { type: String, trim: true, maxlength: 40, default: "" },
    image: { type: String, trim: true, maxlength: 500, default: "" },
  },
  { _id: false }
);

const historySchema = new mongoose.Schema(
  {
    status: { type: String, enum: ORDER_STATUSES, required: true },
    at: { type: Date, required: true },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true, trim: true, maxlength: 30 }, // "ORD48210937"
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    customer: {
      name: { type: String, required: true, trim: true, maxlength: 80 },
      email: { type: String, trim: true, lowercase: true, maxlength: 254, default: "" },
      phone: { type: String, trim: true, maxlength: 20, default: "" },
    },
    address: {
      line1: { type: String, trim: true, maxlength: 200, default: "" },
      line2: { type: String, trim: true, maxlength: 200, default: "" },
      city: { type: String, trim: true, maxlength: 80, default: "" },
      state: { type: String, trim: true, maxlength: 80, default: "" },
      pincode: { type: String, trim: true, maxlength: 10, default: "" },
    },
    items: { type: [itemSchema], validate: (v: unknown[]) => v.length >= 1 && v.length <= 50 },
    subtotal: { type: Number, required: true, min: 0 },
    shipping: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    payment: {
      method: { type: String, enum: PAYMENT_METHODS, required: true },
      paid: { type: Boolean, default: false },
      detail: { type: String, trim: true, maxlength: 60, default: "" }, // "rohit@upi", "ending 4242"
    },
    status: { type: String, enum: ORDER_STATUSES, default: "placed", index: true },
    statusHistory: { type: [historySchema], default: [] },
    deliveredAt: { type: Date },
    cancelledAt: { type: Date },
    cancelReason: { type: String, trim: true, maxlength: 200 },
  },
  { timestamps: true }
);

orderSchema.index({ createdAt: -1 });

export type OrderData = InferSchemaType<typeof orderSchema>;

const Order = (mongoose.models.Order as Model<OrderData>) || mongoose.model<OrderData>("Order", orderSchema);

export default Order;