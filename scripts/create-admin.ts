/**
 * FILE PATH: scripts/create-admin.ts
 * Run with:  npm run admin:create
 *
 * Creates THE SuperAdmin (there is only ever one), or resets the password of the existing
 * SuperAdmin when ADMIN_EMAIL is the same. If a SuperAdmin with a different email already
 * exists, it stops with an error and changes nothing.
 * It reads ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD from .env.local.
 * After it succeeds, DELETE the ADMIN_PASSWORD line from .env.local.
 */
import { connectDB, disconnectDB } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { isEmail, normalizeEmail, passwordProblem } from "@/lib/validate";
import Admin from "@/models/Admin";

async function main() {
  const name = process.env.ADMIN_NAME?.trim() || "Admin";
  const email = normalizeEmail(process.env.ADMIN_EMAIL ?? "");
  const password = process.env.ADMIN_PASSWORD ?? "";

  if (!isEmail(email) || !password) {
    throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD (and optionally ADMIN_NAME) in .env.local, then run again.");
  }
  const problem = passwordProblem(password);
  if (problem) throw new Error(problem);

  await connectDB();
  await Admin.init(); // makes sure the "only one SuperAdmin" index exists

  // Any other SuperAdmin? (older admins saved before roles existed count as SuperAdmin)
  const others = await Admin.find({
    email: { $ne: email },
    $or: [{ role: "SuperAdmin" }, { role: { $exists: false } }],
  }).select("email");
  if (others.length > 0) {
    throw new Error(
      `A SuperAdmin already exists (${others[0].email}). Only one SuperAdmin is allowed, so nothing was changed.\n` +
        `To reset that password, set ADMIN_EMAIL=${others[0].email} and run this again.`
    );
  }

  const passwordHash = await hashPassword(password);
  const existing = await Admin.findOne({ email });

  if (existing) {
    existing.name = name;
    existing.passwordHash = passwordHash;
    existing.role = "SuperAdmin";
    existing.active = true;
    existing.tokenVersion = (existing.tokenVersion ?? 0) + 1; // old tokens stop working
    await existing.save();
    console.log(`Updated the SuperAdmin: ${email} (password reset)`);
  } else {
    await Admin.create({ name, email, passwordHash, role: "SuperAdmin" });
    console.log(`Created the SuperAdmin: ${email}`);
  }
  console.log("Now delete the ADMIN_PASSWORD line from .env.local.");
}

main()
  .catch((err) => {
    console.error(`\n${err instanceof Error ? err.message : err}\n`);
    process.exitCode = 1;
  })
  .finally(() => disconnectDB().catch(() => {}));