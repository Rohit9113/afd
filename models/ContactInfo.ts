/**
 * FILE PATH: models/ContactInfo.ts
 *
 * Contact page ki details. Sirf EK document (key "site"). Jab tak admin pehli baar save na kare,
 * lib/contactInfo.ts ke defaults (data/brand.ts se) use hote hain.
 */
import mongoose, { type InferSchemaType, type Model } from "mongoose";

const contactSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: "site" },
    email: { type: String, required: true, maxlength: 100 },
    phone: { type: String, required: true, maxlength: 30 }, // jaisa dikhana hai: "+91 98765 43210"
    whatsapp: { type: String, default: "", maxlength: 15 }, // sirf digits, country code ke saath. Khaali = WhatsApp button nahi
    address: { type: String, default: "", maxlength: 300 }, // har line alag
    hours: { type: String, default: "", maxlength: 100 },
    intro: { type: String, default: "", maxlength: 200 },
  },
  { timestamps: true }
);

export type ContactInfoData = InferSchemaType<typeof contactSchema>;

const ContactInfo =
  (mongoose.models.ContactInfo as Model<ContactInfoData>) || mongoose.model<ContactInfoData>("ContactInfo", contactSchema);

export default ContactInfo;