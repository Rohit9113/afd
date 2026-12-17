/**
 * FILE PATH: scripts/test-db.ts
 * Run with:  npm run db:test
 *
 * Complete MongoDB connection test (no website or API needed). Checks, in order:
 *   1. MONGODB_URI is set and well formed      6. you can READ it back (same data)
 *   2. a connection can be opened              7. you can UPDATE it
 *   3. the server answers a ping               8. you can DELETE it (and it is gone)
 *   4. the MongoDB server version              9. 20 parallel writes work (connection pool)
 *   5. you can WRITE a document
 * Everything it writes goes to a temporary collection that is cleaned up, even when a step
 * fails. Your real data is never touched.
 * Exit code: 0 = all passed, 1 = something failed.
 */
import { randomUUID } from "node:crypto";
import type { ObjectId } from "mongodb";
import mongoose from "mongoose";
import { connectDB, describeUri, disconnectDB, getMongoUri, pingDB } from "@/lib/db";

const TEST_COLLECTION = "_connection_test";
const runId = randomUUID();
const results: { name: string; ok: boolean }[] = [];

// Turns a raw error into advice about what to do next.
function hintFor(message: string): string | null {
  if (/MONGODB_URI is not set/i.test(message)) {
    return "Create .env.local in the project root with: MONGODB_URI=mongodb://127.0.0.1:27017/ambrand";
  }
  if (/must start with/i.test(message)) return "Fix the start of MONGODB_URI in .env.local.";
  if (/ECONNREFUSED/i.test(message)) {
    return "Nothing is listening at that address. Start MongoDB (the MongoDB service, or: docker compose up -d) and run this again.";
  }
  if (/ENOTFOUND|querySrv|EAI_AGAIN/i.test(message)) {
    return "The host name could not be found. Check the host in MONGODB_URI and your internet connection.";
  }
  if (/auth/i.test(message)) {
    return "Wrong username or password, or the user has no access to this database. URL-encode special characters in the password (@ becomes %40, $ becomes %24).";
  }
  if (/timed out|ServerSelection|ETIMEDOUT/i.test(message)) {
    return "The server did not answer in time. On MongoDB Atlas, add your IP address under Network Access. Also check the port and any firewall.";
  }
  return null;
}

// Runs one check, prints PASS/FAIL, and records the result. Returns true on success.
async function check(name: string, fn: () => unknown): Promise<boolean> {
  const started = Date.now();
  try {
    const detail = await fn();
    results.push({ name, ok: true });
    console.log(`  PASS  ${name}${detail ? `  [${detail}]` : ""}  (${Date.now() - started} ms)`);
    return true;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    results.push({ name, ok: false });
    console.log(`  FAIL  ${name}`);
    console.log(`        ${message}`);
    const hint = hintFor(message);
    if (hint) console.log(`        Tip: ${hint}`);
    return false;
  }
}

async function main() {
  console.log("\nMongoDB connection test\n");

  // Steps 1 and 2 are required: if they fail, the other steps cannot run.
  if (!(await check("1. MONGODB_URI is set and valid", () => describeUri(getMongoUri())))) return;

  const connected = await check("2. Connect to MongoDB", async () => {
    await connectDB();
    return `host ${mongoose.connection.host}, database "${mongoose.connection.name}"`;
  });
  if (!connected) return;

  const db = mongoose.connection.db!;
  const col = db.collection(TEST_COLLECTION);

  await check("3. Ping the server", async () => `${(await pingDB()).pingMs} ms round trip`);

  await check("4. Read MongoDB server version", async () => {
    const info = await db.admin().command({ buildInfo: 1 });
    return `MongoDB ${info.version}`;
  });

  let docId!: ObjectId;
  const written = await check("5. Write a document", async () => {
    const res = await col.insertOne({ runId, note: "connection test", createdAt: new Date() });
    docId = res.insertedId;
    return `inserted ${docId}`;
  });

  if (written) {
    await check("6. Read it back", async () => {
      const found = await col.findOne({ _id: docId });
      if (!found) throw new Error("The document was written but could not be read back.");
      if (found.runId !== runId || found.note !== "connection test") {
        throw new Error("The data read back is different from what was written.");
      }
      return "data matches";
    });

    await check("7. Update it", async () => {
      const res = await col.updateOne({ _id: docId }, { $set: { note: "updated" } });
      if (res.modifiedCount !== 1) throw new Error(`Expected 1 document to change, got ${res.modifiedCount}.`);
      const found = await col.findOne({ _id: docId });
      if (found?.note !== "updated") throw new Error("The update was not saved.");
      return "change saved";
    });

    await check("8. Delete it", async () => {
      const res = await col.deleteOne({ _id: docId });
      if (res.deletedCount !== 1) throw new Error(`Expected to delete 1 document, deleted ${res.deletedCount}.`);
      if (await col.countDocuments({ _id: docId })) throw new Error("The document is still there after deleting.");
      return "document removed";
    });
  }

  await check("9. 20 parallel writes", async () => {
    await Promise.all(Array.from({ length: 20 }, (_, i) => col.insertOne({ runId, parallel: i })));
    const count = await col.countDocuments({ runId, parallel: { $exists: true } });
    if (count !== 20) throw new Error(`Wrote 20 documents but found ${count}.`);
    return "20 of 20 saved";
  });
}

async function cleanup() {
  if (mongoose.connection.readyState !== 1) return;
  try {
    const col = mongoose.connection.db!.collection(TEST_COLLECTION);
    await col.deleteMany({ runId });
    // Remove the temporary collection if it is empty (ignored if dropping is not allowed).
    if ((await col.countDocuments()) === 0) await col.drop().catch(() => {});
  } catch {
    // cleanup is best effort
  }
}

async function run() {
  try {
    await main();
  } finally {
    await cleanup();
    await disconnectDB().catch(() => {});
  }

  const passed = results.filter((r) => r.ok).length;
  console.log("");
  if (results.length === 0 || passed < results.length) {
    console.log(`RESULT: FAILED  (${passed} of ${results.length} checks passed)\n`);
    process.exitCode = 1;
  } else {
    console.log(`RESULT: ALL ${results.length} CHECKS PASSED. The MongoDB connection is healthy.\n`);
  }
}

void run();