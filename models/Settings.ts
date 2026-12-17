/**
 * FILE PATH: models/Settings.ts
 *
 * Store-wide settings. There is only ONE document (key "site"); it is created the first time
 * an admin saves the settings. Until then the defaults in lib/settings.ts are used.
 */
import mongoose, { type InferSchemaType, type Model } from "mongoose";

const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: "site" },
    shippingFee: { type: Number, required: true, min: 0, max: 10000 }, // charged when the order is below freeShippingMin
    freeShippingMin: { type: Number, required: true, min: 0, max: 1000000 }, // order amount from which shipping is free
  },
  { timestamps: true }
);

export type SettingsData = InferSchemaType<typeof settingsSchema>;

const Settings =
  (mongoose.models.Settings as Model<SettingsData>) || mongoose.model<SettingsData>("Settings", settingsSchema);

export default Settings;