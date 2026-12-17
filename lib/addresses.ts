/**
 * FILE PATH: lib/addresses.ts
 *
 * Shared by the customer address APIs: checks an address, shapes it for the frontend, and keeps
 * "exactly one default address" true.
 */
import mongoose from "mongoose";
import { PHONE_RE } from "./validate";
import type { FieldErrors } from "./products";
import Address from "@/models/Address";

export const MAX_ADDRESSES = 10;
export const LABELS = ["Home", "Work", "Other"] as const;
const PINCODE_RE = /^[1-9]\d{5}$/; // Indian 6-digit pincode

const text = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : null);

/**
 * Checks a create / edit body. Required: fullName, phone, line1, city, state, pincode.
 * Optional: line2, label (Home / Work / Other), isDefault. A field that is not sent is not in `set`.
 * Anything else in the body is ignored.
 */
export function parseAddress(body: Record<string, unknown>) {
  const set: Record<string, string> = {};
  const fields: FieldErrors = {};

  const need = (key: string, min: number, max: number, message: string) => {
    const v = text(body[key]);
    if (v === null || v.length < min || v.length > max) fields[key] = message;
    else set[key] = v;
  };
  need("fullName", 2, 60, "Enter the full name (2 to 60 characters)");
  need("line1", 3, 200, "Enter the house number and street (3 to 200 characters)");
  need("city", 2, 60, "Enter the city");
  need("state", 2, 60, "Enter the state");

  const phone = typeof body.phone === "string" ? body.phone.replace(/\s+/g, "") : "";
  if (!PHONE_RE.test(phone)) fields.phone = "Enter a valid 10-digit mobile number";
  else set.phone = phone;

  const pincode = typeof body.pincode === "string" ? body.pincode.trim() : "";
  if (!PINCODE_RE.test(pincode)) fields.pincode = "Enter a valid 6-digit pincode";
  else set.pincode = pincode;

  if (body.line2 !== undefined && body.line2 !== null) {
    const v = text(body.line2);
    if (v === null || v.length > 200) fields.line2 = "Area / landmark can be up to 200 characters";
    else set.line2 = v;
  } else if (body.line2 === null) set.line2 = "";

  if (body.label !== undefined) {
    if (typeof body.label !== "string" || !(LABELS as readonly string[]).includes(body.label)) fields.label = "Label must be Home, Work or Other";
    else set.label = body.label;
  }

  let isDefault: boolean | undefined;
  if (body.isDefault !== undefined) {
    if (typeof body.isDefault !== "boolean") fields.isDefault = "isDefault must be true or false";
    else isDefault = body.isDefault;
  }

  return { set, isDefault, fields };
}

type RawAddress = {
  _id: unknown;
  label?: string | null;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string | null;
  city: string;
  state: string;
  pincode: string;
  isDefault?: boolean | null;
  createdAt?: Date;
  updatedAt?: Date;
};

export const serializeAddress = (a: RawAddress) => ({
  id: String(a._id),
  label: a.label ?? "Home",
  fullName: a.fullName,
  phone: a.phone,
  line1: a.line1,
  line2: a.line2 ?? "",
  city: a.city,
  state: a.state,
  pincode: a.pincode,
  isDefault: !!a.isDefault,
  createdAt: a.createdAt ?? null,
  updatedAt: a.updatedAt ?? null,
});

/** Default address first, then the newest */
export const ADDRESS_SORT = { isDefault: -1, createdAt: -1, _id: -1 } as const;

/**
 * Makes ONE address the default of the customer and clears the flag on the others.
 * The unique index allows a single default per customer, so two requests at the same moment
 * cannot leave two defaults; the loser just tries again.
 */
export async function makeDefault(userId: unknown, addressId: unknown): Promise<boolean> {
  const user = new mongoose.Types.ObjectId(String(userId));
  const id = new mongoose.Types.ObjectId(String(addressId));
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      await Address.updateMany({ user, isDefault: true, _id: { $ne: id } }, { $set: { isDefault: false } });
      const res = await Address.updateOne({ _id: id, user }, { $set: { isDefault: true } });
      return res.matchedCount === 1;
    } catch (err) {
      if ((err as { code?: number }).code !== 11000) throw err;
    }
  }
  return false;
}