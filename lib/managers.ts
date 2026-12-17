/**
 * FILE PATH: lib/managers.ts
 *
 * Shared by the admin "managers" APIs: checks a new manager and shapes it for the frontend.
 * The password hash and tokenVersion are never part of the JSON.
 */
import { isEmail, normalizeEmail, passwordProblem } from "./validate";
import type { FieldErrors } from "./products";

export const MAX_MANAGERS = 20;

export function parseManager(body: Record<string, unknown>) {
  const fields: FieldErrors = {};
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? normalizeEmail(body.email) : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (name.length < 2 || name.length > 60) fields.name = "Enter the name (2 to 60 characters)";
  if (!isEmail(email)) fields.email = "Enter a valid email address";
  if (!password) fields.password = "Enter a password";
  else {
    const problem = passwordProblem(password);
    if (problem) fields.password = problem;
  }
  return { name, email, password, fields };
}

type RawAdmin = {
  _id: unknown;
  name: string;
  email: string;
  role: string;
  active?: boolean | null;
  lastLoginAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
};

export const serializeManager = (a: RawAdmin) => ({
  id: String(a._id),
  name: a.name,
  email: a.email,
  role: a.role,
  active: a.active !== false,
  lastLoginAt: a.lastLoginAt ?? null,
  createdAt: a.createdAt ?? null,
  updatedAt: a.updatedAt ?? null,
});