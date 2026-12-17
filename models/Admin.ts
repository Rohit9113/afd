/**
 * FILE PATH: models/Admin.ts
 *
 * Admin accounts (people who can log in to /admin).
 * Admins are NOT created from a public signup page. Create the SuperAdmin with
 * `npm run admin:create`.
 *
 * Roles:  "SuperAdmin" - only ONE can exist (the database enforces it)
 *         "Manager"    - for employees the SuperAdmin adds later (not built yet)
 */
import mongoose, { type InferSchemaType, type Model } from "mongoose";

const adminSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    // select: false -> the hash is never returned unless a query asks for it with .select("+passwordHash")
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["SuperAdmin", "Manager"], default: "SuperAdmin" },
    active: { type: Boolean, default: true }, // false = cannot log in
    lastLoginAt: { type: Date },
    tokenVersion: { type: Number, default: 0 }, // +1 on logout: every older token stops working
  },
  { timestamps: true } // adds createdAt and updatedAt
);

// Only one admin may have the role "SuperAdmin". A second one is rejected by MongoDB itself.
adminSchema.index({ role: 1 }, { unique: true, partialFilterExpression: { role: "SuperAdmin" } });

export type AdminData = InferSchemaType<typeof adminSchema>;

// "mongoose.models.Admin" stops "model already exists" errors when Next.js reloads the file.
const Admin = (mongoose.models.Admin as Model<AdminData>) || mongoose.model<AdminData>("Admin", adminSchema);

export default Admin;