/**
 * FILE PATH: lib/password.ts
 *
 * Password hashing (bcrypt). Passwords are NEVER stored as text, only as a hash.
 * bcryptjs is pure JavaScript, so it installs everywhere (no native build).
 */
import bcrypt from "bcryptjs";

const COST = 12; // higher = slower for attackers (and a little slower for logins)

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, COST);
}

// A real hash of a random password. When the account does not exist we still compare against
// it, so "no such account" and "wrong password" take the same time (stops account guessing).
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", COST);

/** Returns true if the password matches. Pass undefined when the account was not found. */
export async function verifyPassword(plain: string, hash: string | undefined): Promise<boolean> {
  const matches = await bcrypt.compare(plain, hash ?? DUMMY_HASH);
  return hash ? matches : false;
}