/**
 * FILE PATH: models/Subscriber.ts
 *
 * Emails that joined from the "Subscribe to our newsletter" box in the footer.
 */
import mongoose, { type InferSchemaType, type Model } from "mongoose";

const subscriberSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  },
  { timestamps: true } // createdAt = when the person subscribed
);

export type SubscriberData = InferSchemaType<typeof subscriberSchema>;

const Subscriber =
  (mongoose.models.Subscriber as Model<SubscriberData>) ||
  mongoose.model<SubscriberData>("Subscriber", subscriberSchema);

export default Subscriber;