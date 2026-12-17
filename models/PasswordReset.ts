/**
 * FILE PATH: models/PasswordReset.ts
 *
 * A "forgot password" link. Only the SHA-256 hash of the secret is stored, so even someone who can read the
 * database cannot use a link. Rows delete themselves when they expire (TTL index).
 */
import mongoose, { type InferSchemaType, type Model } from "mongoose";

const passwordResetSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export type PasswordResetData = InferSchemaType<typeof passwordResetSchema>;

const PasswordReset = (mongoose.models.PasswordReset as Model<PasswordResetData>) || mongoose.model<PasswordResetData>("PasswordReset", passwordResetSchema);

export default PasswordReset;