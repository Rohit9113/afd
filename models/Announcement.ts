/**
 * FILE PATH: models/Announcement.ts
 *
 * Messages that slide in the green bar at the top of the website.
 */
import mongoose, { type InferSchemaType, type Model } from "mongoose";

const announcementSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, trim: true, minlength: 2, maxlength: 200 },
    href: { type: String, trim: true, maxlength: 200, default: "/" }, // page opened on click
    active: { type: Boolean, default: true, index: true }, // false = hidden without deleting
    order: { type: Number, default: 0, index: true }, // smaller number shows first
  },
  { timestamps: true }
);

export type AnnouncementData = InferSchemaType<typeof announcementSchema>;

const Announcement =
  (mongoose.models.Announcement as Model<AnnouncementData>) ||
  mongoose.model<AnnouncementData>("Announcement", announcementSchema);

export default Announcement;