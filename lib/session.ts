/**
 * FILE PATH: lib/session.ts
 *
 * Login tokens. After a correct password the server signs a token (JWT) and returns it.
 * The frontend saves it (localStorage) and sends it on every request as:
 *
 *     Authorization: Bearer <token>
 *
 * There are NO cookies. The token in that header is the ONLY way to prove you are logged in,
 * so a request without it, or with a wrong / expired / old / other-role token, is always rejected.
 *
 * One active login per account: every login and every logout raises "tokenVersion" in the
 * database, and a token is only valid while its version matches. So the previous token stops
 * working the moment a new login happens, and a logged-out token is dead at once.
 */
import { headers } from "next/headers";
import mongoose from "mongoose";
import { SignJWT, jwtVerify } from "jose";
import { ServiceError, connectDB } from "./db";
import Admin from "@/models/Admin";
import User from "@/models/User";

export type Role = "admin" | "user";

const ISSUER = "ambrand";
const ALGORITHM = "HS256";
const LONG_SECONDS: Record<Role, number> = { admin: 24 * 3600, user: 30 * 24 * 3600 }; // admin: 1 day, customer "remember me": 30 days
const SHORT_SECONDS = 12 * 3600; // customer without "remember me"

// "Bearer" + a token made of three base64url parts (header.payload.signature). Nothing else is accepted.
const BEARER = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i;

function secretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET?.trim();
  if (!secret || secret.length < 32) {
    throw new ServiceError("AUTH_SECRET is missing or too short. Add a random value of 32+ characters to .env.local");
  }
  return new TextEncoder().encode(secret);
}

/**
 * Signs a login token. tokenVersion must be the account's CURRENT version (after the login bumped it).
 * Admin tokens last 1 day. Customer tokens last 30 days with "remember", otherwise 12 hours.
 */
export async function createSession(role: Role, id: string, remember: boolean, tokenVersion: number): Promise<string> {
  const seconds = role === "admin" ? LONG_SECONDS.admin : remember ? LONG_SECONDS.user : SHORT_SECONDS;

  return new SignJWT({ tv: tokenVersion })
    .setProtectedHeader({ alg: ALGORITHM })
    .setSubject(id)
    .setIssuer(ISSUER)
    .setAudience(role) // a "user" token is rejected when an admin token is expected
    .setIssuedAt()
    .setExpirationTime(`${seconds}s`)
    .sign(secretKey());
}

/** The id and version inside a valid token, or null for anything else. */
async function readSession(role: Role): Promise<{ id: string; tv: number } | null> {
  const header = (await headers()).get("authorization");
  if (!header) return null;

  const token = BEARER.exec(header.trim())?.[1];
  if (!token) return null; // wrong scheme or not shaped like a token

  try {
    const { payload } = await jwtVerify(token, secretKey(), {
      issuer: ISSUER,
      audience: role,
      algorithms: [ALGORITHM], // never accept "none" or any other algorithm
    });
    if (!payload.sub || typeof payload.tv !== "number" || !Number.isInteger(payload.tv)) return null;
    return { id: payload.sub, tv: payload.tv };
  } catch (err) {
    if (err instanceof ServiceError) throw err; // a server setting problem, not a bad token
    return null; // bad signature, expired, wrong issuer / audience ...
  }
}

/** The logged-in admin, or null. Use it at the top of every admin-only API route. */
export async function getCurrentAdmin() {
  const session = await readSession("admin");
  if (!session || !mongoose.isValidObjectId(session.id)) return null;
  await connectDB();
  const admin = await Admin.findById(session.id); // checked against the database every time
  if (!admin || !admin.active) return null; // disabling an admin works at once
  if ((admin.tokenVersion ?? 0) !== session.tv) return null; // an older token (logged out, or a newer login exists)
  return admin;
}

/** The logged-in customer, or null. */
export async function getCurrentUser() {
  const session = await readSession("user");
  if (!session || !mongoose.isValidObjectId(session.id)) return null;
  await connectDB();
  const user = await User.findById(session.id);
  if (!user || user.blocked) return null; // blocking a customer works at once
  if ((user.tokenVersion ?? 0) !== session.tv) return null;
  return user;
}