/**
 * FILE PATH: lib/validate.ts
 *
 * Input checks for the API. The browser also checks these (nicer messages), but the server
 * must always check again, because anyone can call the API directly.
 * The password rules are the same as the signup form (data/users.ts).
 */

export const EMAIL_RE = /^\S+@\S+\.\S+$/;
export const PHONE_RE = /^[6-9]\d{9}$/; // Indian 10-digit mobile number

export const normalizeEmail = (value: string) => value.trim().toLowerCase();

export const isEmail = (value: string) => value.length <= 254 && EMAIL_RE.test(value);

export const PASSWORD_RULES = [
  { label: "at least 8 characters", test: (p: string) => p.length >= 8 },
  { label: "one capital letter (A-Z)", test: (p: string) => /[A-Z]/.test(p) },
  { label: "one small letter (a-z)", test: (p: string) => /[a-z]/.test(p) },
  { label: "one number (0-9)", test: (p: string) => /\d/.test(p) },
  { label: "one special character (@ # $ !)", test: (p: string) => /[^A-Za-z0-9\s]/.test(p) },
];

/** Returns an error message, or null when the password is fine. */
export function passwordProblem(password: string): string | null {
  // bcrypt only uses the first 72 bytes, so a longer password would be silently cut.
  if (Buffer.byteLength(password) > 72) return "Password is too long (maximum 72 characters)";
  const missing = PASSWORD_RULES.filter((r) => !r.test(password)).map((r) => r.label);
  return missing.length ? `Password needs: ${missing.join(", ")}` : null;
}



export const isObjectId = (value: unknown): value is string => typeof value === "string" && /^[a-f0-9]{24}$/i.test(value);