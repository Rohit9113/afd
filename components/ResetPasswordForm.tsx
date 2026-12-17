"use client";

import { useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { HiCheck, HiOutlineEye, HiOutlineEyeSlash, HiOutlineLockClosed, HiXMark } from "react-icons/hi2";
import { PASSWORD_RULES, isStrongPassword, resetPassword } from "@/data/users";
import SectionBg from "./SectionBg";

const EASE = [0.22, 1, 0.36, 1] as const;
const SPRING = { type: "spring" as const, stiffness: 400, damping: 17 };

// The link in the email looks like /reset-password?token=<64 characters>. Read it in the browser.
const noSubscribe = () => () => {};
const readToken = () => new URLSearchParams(window.location.search).get("token")?.trim() ?? "";
const TOKEN_SHAPE = /^[a-f0-9]{64}$/;

type Status = "idle" | "loading" | "done";

export default function ResetPasswordForm() {
  const token = useSyncExternalStore(noSubscribe, readToken, () => "");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [touched, setTouched] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [formError, setFormError] = useState("");
  const [linkDead, setLinkDead] = useState(false); // the server said the link is invalid / expired / used

  const linkBad = !TOKEN_SHAPE.test(token) || linkDead;

  const errors = {
    password: !password ? "Create a new password" : !isStrongPassword(password) ? "Password must meet all the requirements below" : "",
    confirm: !confirm || confirm !== password ? "Passwords do not match" : "",
  };
  const showErr = (k: "password" | "confirm") => (touched ? errors[k] : "");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    setFormError("");
    if (errors.password || errors.confirm || status === "loading") return;

    setStatus("loading");
    const res = await resetPassword(token, password);
    if (!res.ok) {
      setStatus("idle");
      // 400 with a link message = the link cannot be used any more. Anything else (weak password, too many tries) stays on the form.
      if (/reset link/i.test(res.error)) setLinkDead(true);
      else setFormError(res.fields?.newPassword ?? res.error);
      return;
    }
    setStatus("done");
  };

  const eye = (
    <button
      type="button"
      onClick={() => setShow((s) => !s)}
      aria-label={show ? "Hide password" : "Show password"}
      className="rounded-full p-1 text-lg text-green-800/70 transition hover:text-green-900"
    >
      {show ? <HiOutlineEyeSlash /> : <HiOutlineEye />}
    </button>
  );

  const field = (id: string, label: string, value: string, set: (v: string) => void, err: string, withEye: boolean) => (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-green-950">
        {label}
      </label>
      <div className="relative">
        <span className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-lg ${err ? "text-red-400" : "text-green-700/60"}`}>
          <HiOutlineLockClosed />
        </span>
        <input
          id={id}
          name={id}
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => set(e.target.value)}
          autoComplete="new-password"
          aria-invalid={!!err}
          aria-describedby={err ? `${id}-err` : undefined}
          disabled={status === "loading"}
          className={`w-full rounded-xl border bg-white py-3 pl-11 text-sm text-green-950 outline-none transition placeholder:text-gray-400 focus:ring-4 disabled:opacity-70 ${withEye ? "pr-11" : "pr-4"} ${
            err ? "border-red-400 focus:border-red-500 focus:ring-red-500/10" : "border-green-200 focus:border-green-700 focus:ring-green-700/10"
          }`}
        />
        {withEye && <span className="absolute right-3 top-1/2 -translate-y-1/2">{eye}</span>}
      </div>
      {err && (
        <p id={`${id}-err`} role="alert" className="mt-1 text-xs font-medium text-red-600">
          {err}
        </p>
      )}
    </div>
  );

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
          {status === "done" ? (
            <motion.div key="done" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="text-center">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 300, damping: 14, delay: 0.1 }}
                className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-green-700 text-4xl text-white shadow-lg"
              >
                <HiCheck />
              </motion.div>
              <h1 className="mt-6 text-2xl font-bold text-green-950">Password changed</h1>
              <p className="mt-2 text-sm text-green-900/70">Your password has been updated. Please log in with your new password.</p>
              <motion.div whileHover={{ scale: 1.06 }} whileTap={{ scale: 0.95 }} transition={SPRING} className="mt-8 inline-block">
                <Link href="/login" className="inline-block rounded-full bg-green-800 px-8 py-3 text-sm font-bold text-white shadow-lg hover:bg-green-700">
                  LOG IN
                </Link>
              </motion.div>
            </motion.div>
          ) : linkBad ? (
            <motion.div key="bad" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-red-100 text-4xl text-red-600">
                <HiXMark />
              </div>
              <h1 className="mt-6 text-2xl font-bold text-green-950">This link cannot be used</h1>
              <p className="mt-2 text-sm text-green-900/70">The reset link is invalid, has expired (it works for 30 minutes) or was already used. Please ask for a new one.</p>
              <motion.div whileHover={{ scale: 1.06 }} whileTap={{ scale: 0.95 }} transition={SPRING} className="mt-8 inline-block">
                <Link href="/forgot-password" className="inline-block rounded-full bg-green-800 px-8 py-3 text-sm font-bold text-white shadow-lg hover:bg-green-700">
                  GET A NEW LINK
                </Link>
              </motion.div>
            </motion.div>
          ) : (
            <motion.form key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} onSubmit={handleSubmit} noValidate>
              <h1 className="text-center text-2xl font-bold text-green-950">Set a new password</h1>
              <p className="mt-1 text-center text-sm text-green-900/70">Choose a strong password you do not use anywhere else.</p>

              <div className="mt-6 space-y-4">
                <div>
                  {field("newPassword", "New password", password, setPassword, showErr("password"), true)}
                  {password && (
                    <ul className="mt-3 grid gap-1.5 sm:grid-cols-2" aria-label="Password requirements">
                      {PASSWORD_RULES.map((rule) => {
                        const pass = rule.test(password);
                        return (
                          <li key={rule.id} className={`flex items-center gap-2 text-xs font-medium transition-colors ${pass ? "text-green-700" : "text-gray-500"}`}>
                            <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-white ${pass ? "bg-green-600" : "bg-gray-300"}`}>
                              {pass ? <HiCheck size={10} /> : <HiXMark size={10} />}
                            </span>
                            {rule.label}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
                {field("confirmPassword", "Confirm new password", confirm, setConfirm, showErr("confirm"), false)}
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
                    SAVING...
                  </>
                ) : (
                  "SET NEW PASSWORD"
                )}
              </motion.button>
            </motion.form>
          )}
        </AnimatePresence>
      </motion.div>
    </main>
  );
}