/**
 * FILE PATH: lib/db.ts
 *
 * MongoDB connection (mongoose). The only place that knows how to connect.
 * The connection string comes from MONGODB_URI in .env.local, so moving to another
 * server (Atlas, a VPS...) means changing that one line, not code.
 *
 *   import { connectDB } from "@/lib/db";
 *   await connectDB();   // then use your models
 *
 * Server only (route handlers, scripts). Never import it in a client component.
 */
import mongoose from "mongoose";

/** Thrown when the database (or a required setting) is not available. The API turns it into a 503. */
export class ServiceError extends Error {}

type Cache = {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
  uri: string | null; // the URI we are connected with
};

// In development the file reloads often. Keeping the cache on globalThis means
// we do not open a new connection every time.
const g = globalThis as typeof globalThis & { __mongoose?: Cache };
const cache: Cache = (g.__mongoose ??= { conn: null, promise: null, uri: null });

/** Removes username, password and ?options so a URI is safe to print in logs. */
export function describeUri(uri: string): string {
  return uri.replace(/^(mongodb(?:\+srv)?:\/\/)[^/]*@/, "$1").split("?")[0];
}

/** Reads and validates MONGODB_URI. */
export function getMongoUri(): string {
  const uri = process.env.MONGODB_URI?.trim();

  if (!uri) {
    throw new ServiceError(
      "MONGODB_URI is not set. Add this line to .env.local in the project root: " +
        "MONGODB_URI=mongodb://127.0.0.1:27017/ambrand"
    );
  }
  if (!/^mongodb(\+srv)?:\/\//.test(uri)) {
    throw new ServiceError('MONGODB_URI must start with "mongodb://" or "mongodb+srv://".');
  }
  return uri;
}

/** Connects once and reuses the connection. */
export async function connectDB(): Promise<typeof mongoose> {
  const uri = getMongoUri();

  // MONGODB_URI changed while the server was running: close the old connection and open a new one.
  if (cache.uri && cache.uri !== uri) {
    await mongoose.disconnect().catch(() => {});
    cache.conn = null;
    cache.promise = null;
  }

  if (cache.conn && mongoose.connection.readyState === 1) return cache.conn;

  if (!cache.promise) {
    cache.uri = uri;
    cache.promise = mongoose
      .connect(uri, {
        serverSelectionTimeoutMS: 5000, // fail in 5 seconds if MongoDB is unreachable (default is 30)
        bufferCommands: false, // if the DB is down, fail right away instead of queueing queries
      })
      .catch((err: unknown) => {
        cache.promise = null; // let the next request try again
        cache.uri = null;
        const reason = err instanceof Error ? err.message : String(err);
        throw new ServiceError(`Could not connect to MongoDB (${describeUri(uri)}): ${reason}`, { cause: err });
      });
  }

  cache.conn = await cache.promise;
  return cache.conn;
}

/** Sends a real "ping" to the database. Returns how long it took in ms. */
export async function pingDB(): Promise<{ name: string; host: string; pingMs: number }> {
  const m = await connectDB();
  const started = Date.now();
  await m.connection.db!.command({ ping: 1 });
  return { name: m.connection.name, host: m.connection.host, pingMs: Date.now() - started };
}

export async function disconnectDB(): Promise<void> {
  await mongoose.disconnect();
  cache.conn = null;
  cache.promise = null;
  cache.uri = null;
}