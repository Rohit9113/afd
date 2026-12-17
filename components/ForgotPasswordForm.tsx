"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { HiOutlineArrowLeft, HiOutlineEnvelope } from "react-icons/hi2";
import { requestPasswordReset } from "@/data/users";
import SectionBg from "./SectionBg";

const EASE = [0.22, 1, 0.36, 1] as const;
const SPRING = { type: "spring" as const, stiffness: 400, damping: 17 };
const RESEND_SECONDS = 30; // wait before the customer can ask for another email

type Status = "idle" | "loading" | "sent";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [formError, setFormError] = useState("");
  const [wait, setWait] = useState(0); // seconds left before "Send again" works

  const trimmed = email.trim();
  const problem = !trimmed ? "Enter your email address" : !/^\S+@\S+\.\S+$/.test(trimmed) ? "Enter a valid email address" : "";
  const error = touched ? problem : "";

  // Countdown for "Send again"
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const send = async () => {
    setTouched(true);
    setFormError("");
    if (problem || status === "loading") return;

    setStatus("loading");
    const res = await requestPasswordReset(trimmed);
    if (!res.ok) {
      setFormError(res.error);
      setStatus(status === "sent" ? "sent" : "idle");
      return;
    }
    setStatus("sent");
    setWait(RESEND_SECONDS);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void send();
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <SectionBg />

      <motion.div
        initial={{ opacity: 0, y: 40, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, ease: EASE }}
        className="relative w-full max-w-md rounded-3xl border border-white bg-white/90 p-6 shadow-2xl backdrop-blur-sm sm:p-8"
      >
        <Link href="/" aria-label="Home" className="mb-5 flex justify-center">
          <Image src="/ambrand.jpeg" alt="AM Brand" width={140} height={48} priority className="h-12 w-auto object-contain" />
        </Link>

        <AnimatePresence mode="wait">
          {status === "sent" ? (
            <motion.div key="sent" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="text-center">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 300, damping: 14, delay: 0.1 }}
                className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-green-700 text-4xl text-white shadow-lg"
              >
                <HiOutlineEnvelope />
              </motion.div>
              <h1 className="mt-6 text-2xl font-bold text-green-950">Check your email</h1>
              <p className="mt-2 text-sm text-green-900/70">
                If <span className="break-all font-semibold text-green-950">{trimmed}</span> is registered, we have sent a link to set a new password. It works for 30 minutes and only once.
              </p>
              <p className="mt-3 text-xs text-green-900/60">Not there? Look in your spam folder.</p>

              <AnimatePresence>
                {formError && (
                  <motion.p role="alert" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                    {formError}
                  </motion.p>
                )}
              </AnimatePresence>

              <button
                type="button"
                onClick={() => void send()}
                disabled={wait > 0}
                className="mt-6 w-full rounded-full border-2 border-green-800 py-3 text-sm font-bold text-green-800 transition-colors hover:bg-green-800 hover:text-white disabled:cursor-not-allowed disabled:border-gray-300 disabled:text-gray-400 disabled:hover:bg-transparent disabled:hover:text-gray-400"
              >
                {wait > 0 ? `SEND AGAIN IN ${wait}s` : "SEND AGAIN"}
              </button>
              <Link href="/login" className="mt-4 inline-block text-sm font-bold text-green-700 underline-offset-2 hover:underline">
                Back to log in
              </Link>
            </motion.div>
          ) : (
            <motion.form key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} onSubmit={handleSubmit} noValidate>
              <h1 className="text-center text-2xl font-bold text-green-950">Forgot your password?</h1>
              <p className="mt-1 text-center text-sm text-green-900/70">Enter your email and we will send you a link to set a new one.</p>

              <div className="mt-6">
                <label htmlFor="forgot-email" className="mb-1.5 block text-sm font-semibold text-green-950">
                  Email
                </label>
                <div className="relative">
                  <span className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-lg ${error ? "text-red-400" : "text-green-700/60"}`}>
                    <HiOutlineEnvelope />
                  </span>
                  <input
                    id="forgot-email"
                    name="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onBlur={() => setTouched(true)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    autoFocus
                    aria-invalid={!!error}
                    aria-describedby={error ? "forgot-email-err" : undefined}
                    className={`w-full rounded-xl border bg-white py-3 pl-11 pr-4 text-sm text-green-950 outline-none transition placeholder:text-gray-400 focus:ring-4 ${
                      error ? "border-red-400 focus:border-red-500 focus:ring-red-500/10" : "border-green-200 focus:border-green-700 focus:ring-green-700/10"
                    }`}
                  />
                </div>
                {error && (
                  <p id="forgot-email-err" role="alert" className="mt-1 text-xs font-medium text-red-600">
                    {error}
                  </p>
                )}
              </div>

              <AnimatePresence>
                {formError && (
                  <motion.p role="alert" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                    {formError}
                  </motion.p>
                )}
              </AnimatePresence>

              <motion.button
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
                    SENDING...
                  </>
                ) : (
                  "SEND RESET LINK"
                )}
              </motion.button>

              <p className="mt-5 text-center text-sm text-green-900/70">
                <Link href="/login" className="inline-flex items-center gap-1.5 font-bold text-green-700 underline-offset-2 hover:underline">
                  <HiOutlineArrowLeft size={14} />
                  Back to log in
                </Link>
              </p>
            </motion.form>
          )}
        </AnimatePresence>
      </motion.div>
    </main>
  );
}