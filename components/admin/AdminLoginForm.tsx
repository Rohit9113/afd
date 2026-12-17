"use client";

/**
 * FILE PATH: components/admin/AdminLoginForm.tsx
 * Isko use karta hai: app/admin/login/page.tsx
 *
 * Login real API se hota hai: POST /api/admin/login (MongoDB).
 * Admin pehle `npm run admin:create` se banta hai.
 *
 * Paths:
 *   /admin/login      -> ye page
 *   /admin/dashboard  -> login ke baad yahan jayega (app/admin/(panel)/dashboard/page.tsx)
 *   /                 -> "Back to website" link
 */

import { useEffect, useId, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, type Variants } from "motion/react";
import {
  HiCheck,
  HiOutlineArrowLeft,
  HiOutlineEnvelope,
  HiOutlineEye,
  HiOutlineEyeSlash,
  HiOutlineLockClosed,
  HiOutlineShieldCheck,
} from "react-icons/hi2";
import { loginAdmin, saveAdminSession } from "@/data/admin";
import { useAdminAuth } from "@/hooks/useAdminAuth";

/* ---------- Config ---------- */
const EASE = [0.22, 1, 0.36, 1] as const;
const SPRING = { type: "spring" as const, stiffness: 400, damping: 17 };

// Login ke baad kahan jana hai
const AFTER_LOGIN_PATH = "/admin/dashboard";

const FEATURES = [
  "Manage products, prices & stock",
  "Update announcement bar & banners",
  "Track and update customer orders",
  "View newsletter subscribers",
];

/* ---------- Validation ---------- */
type Values = { email: string; password: string };
type Errors = Partial<Record<"email" | "password", string>>;
type Status = "idle" | "loading" | "success";

function validate(v: Values): Errors {
  const e: Errors = {};
  if (!v.email.trim()) e.email = "Enter your admin email";
  else if (!/^\S+@\S+\.\S+$/.test(v.email.trim())) e.email = "Enter a valid email address";
  if (!v.password) e.password = "Enter your password";
  return e;
}

/* ---------- Animations ---------- */
const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08, delayChildren: 0.15 } },
};
const rise: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
};

/* ---------- Error text ---------- */
function FieldError({ id, message }: { id: string; message?: string }) {
  return (
    <AnimatePresence initial={false}>
      {message && (
        <motion.p
          id={id}
          role="alert"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="overflow-hidden text-xs font-medium text-red-600"
        >
          <span className="mt-1 block">{message}</span>
        </motion.p>
      )}
    </AnimatePresence>
  );
}

/* ---------- Main ---------- */
export default function AdminLoginForm() {
  const router = useRouter();
  const { admin, ready } = useAdminAuth();
  const emailId = useId();
  const passId = useId();

  const [values, setValues] = useState<Values>({ email: "", password: "" });
  const [touched, setTouched] = useState({ email: false, password: false });
  const [showPass, setShowPass] = useState(false);
  const [capsOn, setCapsOn] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [formError, setFormError] = useState("");

  const errors = useMemo(() => validate(values), [values]);
  const err = (k: "email" | "password") => (touched[k] ? errors[k] : undefined);

  const inputBase =
    "w-full rounded-xl border bg-white py-3 pl-11 text-sm text-green-950 outline-none transition placeholder:text-gray-400 focus:ring-4";
  const ok = "border-green-200 focus:border-green-700 focus:ring-green-700/10";
  const bad = "border-red-400 focus:border-red-500 focus:ring-red-500/10";

  // Pehle se login hai to seedha dashboard par bhejo (login ke dauran nahi, warna success animation kat jayegi)
  useEffect(() => {
    if (ready && admin && status === "idle") router.replace(AFTER_LOGIN_PATH);
  }, [ready, admin, status, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ email: true, password: true });
    setFormError("");
    if (Object.keys(errors).length > 0) return;

    setStatus("loading");

    const result = await loginAdmin(values.email, values.password);

    if (!result.ok) {
      setFormError(result.error);
      setStatus("idle");
      return;
    }

    saveAdminSession(result.admin);

    setStatus("success");
    setTimeout(() => {
      router.push(AFTER_LOGIN_PATH);
      router.refresh();
    }, 1200);
  };

  return (
    <main className="relative min-h-screen overflow-hidden bg-green-950">
      {/* ---------- Background ---------- */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-linear-to-br from-green-950 via-green-900 to-emerald-900" />
        <div
          className="absolute inset-0 opacity-30"
          style={{
            backgroundImage: "radial-gradient(circle, #ffffff22 1.5px, transparent 1.5px)",
            backgroundSize: "28px 28px",
          }}
        />
        <motion.div
          animate={{ x: [0, 40, 0], y: [0, 25, 0] }}
          transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -left-20 -top-20 h-72 w-72 rounded-full bg-emerald-400/20 blur-3xl"
        />
        <motion.div
          animate={{ x: [0, -40, 0], y: [0, -25, 0] }}
          transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -bottom-24 -right-20 h-80 w-80 rounded-full bg-amber-400/20 blur-3xl"
        />
      </div>

      <div className="relative mx-auto grid min-h-screen max-w-6xl items-center gap-10 px-4 py-10 lg:grid-cols-2 lg:gap-16">
        {/* ---------- Left: brand panel (desktop) ---------- */}
        <motion.aside variants={stagger} initial="hidden" animate="show" className="hidden flex-col text-white lg:flex">
          <motion.div variants={rise} className="flex items-center gap-3">
            <span className="rounded-xl bg-white p-2">
              <Image src="/ambrand.jpeg" alt="AM Brand" width={140} height={48} priority className="h-10 w-auto object-contain" />
            </span>
            <span className="rounded-full bg-amber-400/20 px-3 py-1 text-xs font-bold uppercase tracking-widest text-amber-300">
              Admin
            </span>
          </motion.div>

          <motion.h1 variants={rise} className="mt-8 text-4xl font-extrabold leading-tight xl:text-5xl">
            Run your store{" "}
            <span className="bg-linear-to-r from-amber-300 to-emerald-300 bg-clip-text text-transparent">
              your way
            </span>
          </motion.h1>

          <motion.p variants={rise} className="mt-4 max-w-md text-lg text-green-200">
            Log in to manage everything on your website from one place.
          </motion.p>

          <ul className="mt-8 space-y-3">
            {FEATURES.map((f) => (
              <motion.li key={f} variants={rise} className="flex items-center gap-3 text-green-50">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
                  <HiCheck size={14} />
                </span>
                {f}
              </motion.li>
            ))}
          </ul>
        </motion.aside>

        {/* ---------- Right: form card ---------- */}
        <motion.div
          initial={{ opacity: 0, y: 40, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.6, ease: EASE }}
          className="mx-auto w-full max-w-md rounded-3xl border border-white/60 bg-white p-6 shadow-2xl sm:p-8"
        >
          <AnimatePresence mode="wait">
            {status === "success" ? (
              <motion.div key="success" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="py-10 text-center">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 300, damping: 14, delay: 0.1 }}
                  className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-green-700 text-4xl text-white shadow-lg"
                >
                  <HiCheck />
                </motion.div>
                <h2 className="mt-6 text-2xl font-bold text-green-950">Login successful</h2>
                <p className="mt-2 text-sm text-green-900/70">Taking you to the dashboard...</p>
              </motion.div>
            ) : (
              <motion.form key="form" variants={stagger} initial="hidden" animate="show" onSubmit={handleSubmit} noValidate>
                {/* Mobile logo */}
                <div className="mb-4 flex justify-center lg:hidden">
                  <Image src="/ambrand.jpeg" alt="AM Brand" width={140} height={48} className="h-12 w-auto object-contain" />
                </div>

                <motion.div variants={rise} className="mb-6 text-center lg:text-left">
                  <span className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-green-50 text-2xl text-green-700 ring-1 ring-green-200">
                    <HiOutlineShieldCheck />
                  </span>
                  <h2 className="text-2xl font-bold text-green-950">Admin login</h2>
                  <p className="mt-1 text-sm text-green-900/70">Authorised personnel only</p>
                </motion.div>

                <div className="space-y-4">
                  {/* Email */}
                  <motion.div variants={rise}>
                    <label htmlFor={emailId} className="mb-1.5 block text-sm font-semibold text-green-950">
                      Email
                    </label>
                    <div className="relative">
                      <span className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-lg ${err("email") ? "text-red-400" : "text-green-700/60"}`}>
                        <HiOutlineEnvelope />
                      </span>
                      <input
                        id={emailId}
                        name="email"
                        type="email"
                        inputMode="email"
                        value={values.email}
                        onChange={(e) => setValues((v) => ({ ...v, email: e.target.value }))}
                        onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                        placeholder="admin@yourbrand.com"
                        autoComplete="username"
                        autoFocus
                        aria-invalid={!!err("email")}
                        aria-describedby={err("email") ? `${emailId}-err` : undefined}
                        className={`${inputBase} pr-4 ${err("email") ? bad : ok}`}
                      />
                    </div>
                    <FieldError id={`${emailId}-err`} message={err("email")} />
                  </motion.div>

                  {/* Password */}
                  <motion.div variants={rise}>
                    <label htmlFor={passId} className="mb-1.5 block text-sm font-semibold text-green-950">
                      Password
                    </label>
                    <div className="relative">
                      <span className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-lg ${err("password") ? "text-red-400" : "text-green-700/60"}`}>
                        <HiOutlineLockClosed />
                      </span>
                      <input
                        id={passId}
                        name="password"
                        type={showPass ? "text" : "password"}
                        value={values.password}
                        onChange={(e) => setValues((v) => ({ ...v, password: e.target.value }))}
                        onBlur={() => {
                          setTouched((t) => ({ ...t, password: true }));
                          setCapsOn(false);
                        }}
                        // Caps Lock on ho to warning dikhao
                        onKeyUp={(e) => setCapsOn(e.getModifierState("CapsLock"))}
                        placeholder="Enter your password"
                        autoComplete="current-password"
                        aria-invalid={!!err("password")}
                        aria-describedby={err("password") ? `${passId}-err` : undefined}
                        className={`${inputBase} pr-11 ${err("password") ? bad : ok}`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((s) => !s)}
                        aria-label={showPass ? "Hide password" : "Show password"}
                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-lg text-green-800/70 transition hover:text-green-900"
                      >
                        {showPass ? <HiOutlineEyeSlash /> : <HiOutlineEye />}
                      </button>
                    </div>

                    <AnimatePresence initial={false}>
                      {capsOn && (
                        <motion.p
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0 }}
                          className="mt-1 text-xs font-medium text-amber-600"
                        >
                          Caps Lock is on
                        </motion.p>
                      )}
                    </AnimatePresence>
                    <FieldError id={`${passId}-err`} message={err("password")} />
                  </motion.div>
                </div>

                {/* Server / login error */}
                <AnimatePresence>
                  {formError && (
                    <motion.p
                      role="alert"
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
                    >
                      {formError}
                    </motion.p>
                  )}
                </AnimatePresence>

                <motion.button
                  variants={rise}
                  type="submit"
                  disabled={status === "loading"}
                  whileHover={status === "loading" ? undefined : { scale: 1.03 }}
                  whileTap={status === "loading" ? undefined : { scale: 0.97 }}
                  transition={SPRING}
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-green-800 py-3.5 text-sm font-bold text-white shadow-lg transition-colors hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {status === "loading" ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      LOGGING IN...
                    </>
                  ) : (
                    "LOG IN"
                  )}
                </motion.button>

                <motion.div variants={rise} className="mt-5 text-center">
                  <Link
                    href="/"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-green-700 underline-offset-2 hover:underline"
                  >
                    <HiOutlineArrowLeft size={14} />
                    Back to website
                  </Link>
                </motion.div>
              </motion.form>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </main>
  );
}