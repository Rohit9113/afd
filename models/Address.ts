/**
 * FILE PATH: models/Address.ts
 *
 * A customer's saved delivery addresses. Every address belongs to ONE customer ("user").
 */
import mongoose, { type InferSchemaType, type Model } from "mongoose";

const addressSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    label: { type: String, enum: ["Home", "Work", "Other"], default: "Home" },
    fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 }, // who receives the parcel
    phone: { type: String, required: true, match: /^[6-9]\d{9}$/ }, // the courier calls this number
    line1: { type: String, required: true, trim: true, minlength: 3, maxlength: 200 }, // house no, street
    line2: { type: String, trim: true, maxlength: 200, default: "" }, // area, landmark (optional)
    city: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    state: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    pincode: { type: String, required: true, match: /^[1-9]\d{5}$/ },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// The database itself allows only ONE default address per customer
addressSchema.index({ user: 1 }, { unique: true, partialFilterExpression: { isDefault: true }, name: "one_default_per_user" });

export type AddressData = InferSchemaType<typeof addressSchema>;

const Address = (mongoose.models.Address as Model<AddressData>) || mongoose.model<AddressData>("Address", addressSchema);

export default Address;