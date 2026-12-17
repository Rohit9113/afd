/**
 * FILE PATH: models/User.ts
 *
 * Customer accounts (people who shop on the website).
 * Fields match the signup form: name, email, phone, password.
 */
import mongoose, { type InferSchemaType, type Model } from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    phone: { type: String, required: true, unique: true, match: /^[6-9]\d{9}$/ }, // 10-digit Indian mobile
    passwordHash: { type: String, required: true, select: false },
    blocked: { type: Boolean, default: false }, // true = admin has blocked this customer
    lastLoginAt: { type: Date },
    tokenVersion: { type: Number, default: 0 }, // +1 on logout: every older token stops working
  },
  { timestamps: true }
);

export type UserData = InferSchemaType<typeof userSchema>;

const User = (mongoose.models.User as Model<UserData>) || mongoose.model<UserData>("User", userSchema);

export default User;