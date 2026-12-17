/**
 * FILE PATH: lib/contactInfo.ts
 *
 * Contact page ki details: defaults, checking, aur current values dene wala function.
 */
import { BRAND } from "@/data/brand";
import ContactInfo from "@/models/ContactInfo";
import type { FieldErrors } from "./products";

export type ContactData = { email: string; phone: string; whatsapp: string; address: string; hours: string; intro: string };

export const DEFAULT_CONTACT: ContactData = {
  email: BRAND.email,
  phone: BRAND.phone,
  whatsapp: BRAND.phoneDigits,
  address: BRAND.address.join("\n"),
  hours: BRAND.hours,
  intro: "Questions about an order or a product? We are happy to help.",
};

/** Current contact details (default agar admin ne kabhi save nahi kiya). connectDB() pehle bulao. */
export async function getContact(): Promise<ContactData & { updatedAt: Date | null }> {
  const doc = await ContactInfo.findOne({ key: "site" }).lean();
  if (!doc) return { ...DEFAULT_CONTACT, updatedAt: null };
  return {
    email: doc.email,
    phone: doc.phone,
    whatsapp: doc.whatsapp ?? "",
    address: doc.address ?? "",
    hours: doc.hours ?? "",
    intro: doc.intro ?? "",
    updatedAt: doc.updatedAt ?? null,
  };
}

const text = (v: unknown) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim() : null);

/** Body check: chhe ke chhe fields bhejne hain (khaali string chalegi jahan optional hai). */
export function parseContact(body: Record<string, unknown>) {
  const fields: FieldErrors = {};
  const KEYS = ["email", "phone", "whatsapp", "address", "hours", "intro"];

  const unknown = Object.keys(body).filter((k) => !KEYS.includes(k));
  if (unknown.length) fields[unknown[0]] = "Unknown field";

  const email = text(body.email);
  if (email === null || email.length > 100 || !/^\S+@\S+\.\S+$/.test(email)) fields.email = "Enter a valid email address";

  const phone = text(body.phone);
  if (phone === null || phone.length < 5 || phone.length > 30 || !/\d{5,}/.test(phone.replace(/\D/g, ""))) fields.phone = "Enter a valid phone number (5 to 30 characters)";

  // WhatsApp: sirf digits rakhte hain. Khaali ho sakta hai.
  const waRaw = body.whatsapp === undefined ? "" : text(body.whatsapp);
  const whatsapp = waRaw === null ? null : waRaw.replace(/\D/g, "");
  if (whatsapp === null || (whatsapp !== "" && (whatsapp.length < 10 || whatsapp.length > 15))) {
    fields.whatsapp = "Enter 10 to 15 digits with the country code (for example 919876543210), or leave it empty";
  }

  const address = body.address === undefined ? "" : text(body.address);
  if (address === null || address.length > 300) fields.address = "Address can be at most 300 characters";
  const hours = body.hours === undefined ? "" : text(body.hours);
  if (hours === null || hours.length > 100) fields.hours = "Timings can be at most 100 characters";
  const intro = body.intro === undefined ? "" : text(body.intro);
  if (intro === null || intro.length > 200) fields.intro = "Intro can be at most 200 characters";

  return {
    value: { email: email ?? "", phone: phone ?? "", whatsapp: whatsapp ?? "", address: address ?? "", hours: hours ?? "", intro: intro ?? "" },
    fields,
  };
}