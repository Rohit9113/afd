"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, type Variants } from "motion/react";
import {
  HiCheck,
  HiOutlineArrowRightOnRectangle,
  HiOutlineEnvelope,
  HiOutlineEye,
  HiOutlineEyeSlash,
  HiOutlineLockClosed,
  HiOutlinePencilSquare,
  HiOutlinePhone,
  HiOutlineShoppingBag,
  HiOutlineUser,
  HiXMark,
} from "react-icons/hi2";
import { useRequireAuth } from "@/hooks/useAuth";
import { PASSWORD_RULES, changePassword, isStrongPassword, logoutUser, updateProfile, type SessionUser } from "@/data/users";
import SectionBg from "./SectionBg";

const EASE = [0.22, 1, 0.36, 1] as const;
const SPRING = { type: "spring" as const, stiffness: 400, damping: 17 };

const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.1, delayChildren: 0.1 } },
};
const rise: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
};

const inputBase =
  "w-full rounded-xl border bg-white py-3 pl-11 text-sm text-green-950 outline-none transition placeholder:text-gray-400 focus:ring-4 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500";
const okBorder = "border-green-200 focus:border-green-700 focus:ring-green-700/10";
const badBorder = "border-red-400 focus:border-red-500 focus:ring-red-500/10";

/* ---------- Small reusable input ---------- */
type InputProps = {
  label: string;
  name: string;
  value: string;
  onChange?: (value: string) => void;
  icon: React.ReactNode;
  error?: string;
  hint?: string;
  type?: string;
  disabled?: boolean;
  inputMode?: "text" | "numeric";
  maxLength?: number;
  autoComplete?: string;
  right?: React.ReactNode;
};

function Input({ label, name, value, onChange, icon, error, hint, type = "text", disabled, inputMode, maxLength, autoComplete, right }: InputProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-green-950">
        {label}
      </label>
      <div className="relative">
        <span className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-lg ${error ? "text-red-400" : "text-green-700/60"}`}>{icon}</span>
        <input
          id={id}
          name={name}
          type={type}
          value={value}
          onChange={onChange ? (e) => onChange(e.target.value) : undefined}
          readOnly={!onChange}
          disabled={disabled}
          inputMode={inputMode}
          maxLength={maxLength}
          autoComplete={autoComplete}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-err` : undefined}
          className={`${inputBase} ${right ? "pr-11" : "pr-4"} ${error ? badBorder : okBorder}`}
        />
        {right && <span className="absolute right-3 top-1/2 -translate-y-1/2">{right}</span>}
      </div>
      {error ? (
        <p id={`${id}-err`} role="alert" className="mt-1 text-xs font-medium text-red-600">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1 text-xs text-green-900/60">{hint}</p>
      ) : null}
    </div>
  );
}

/* ---------- Result message (green / red box) ---------- */
type Msg = { kind: "ok" | "error"; text: string } | null;

function Notice({ msg }: { msg: Msg }) {
  return (
    <AnimatePresence initial={false}>
      {msg && (
        <motion.p
          key={msg.text}
          role={msg.kind === "error" ? "alert" : "status"}
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className={`mt-4 rounded-xl px-4 py-3 text-sm font-medium ${msg.kind === "ok" ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"}`}
        >
          {msg.text}
        </motion.p>
      )}
    </AnimatePresence>
  );
}

const card = "rounded-2xl border border-white bg-white/90 p-6 shadow-md backdrop-blur-sm";

/* ---------- Edit profile (name + mobile; the email cannot be changed) ---------- */
function ProfileCard({ user }: { user: SessionUser }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone);
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({});
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  const startEdit = () => {
    setName(user.name);
    setPhone(user.phone);
    setErrors({});
    setMsg(null);
    setEditing(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const found: { name?: string; phone?: string } = {};
    if (name.trim().length < 2 || name.trim().length > 60) found.name = "Please enter your full name";
    if (!/^[6-9]\d{9}$/.test(phone)) found.phone = "Enter a valid 10-digit mobile number";
    setErrors(found);
    if (Object.keys(found).length) return;

    const changes: { name?: string; phone?: string } = {};
    if (name.trim() !== user.name) changes.name = name.trim();
    if (phone !== user.phone) changes.phone = phone;
    if (Object.keys(changes).length === 0) {
      setEditing(false); // nothing to save
      return;
    }

    setSaving(true);
    const res = await updateProfile(changes);
    setSaving(false);

    if (!res.ok) {
      if (res.fields && (res.fields.name || res.fields.phone)) setErrors({ name: res.fields.name, phone: res.fields.phone });
      setMsg({ kind: "error", text: res.error });
      return;
    }
    setEditing(false);
    setMsg({ kind: "ok", text: "Profile updated." });
  };

  return (
    <motion.section variants={rise} className={`mt-6 ${card}`} aria-labelledby="profile-heading">
      <div className="flex items-center justify-between gap-3">
        <h2 id="profile-heading" className="font-bold text-green-950">
          My details
        </h2>
        {!editing && (
          <button
            type="button"
            onClick={startEdit}
            className="flex items-center gap-1.5 rounded-full border-2 border-green-800 px-4 py-1.5 text-xs font-bold text-green-800 transition-colors hover:bg-green-800 hover:text-white"
          >
            <HiOutlinePencilSquare size={16} />
            EDIT
          </button>
        )}
      </div>

      {editing ? (
        <form onSubmit={save} noValidate className="mt-4 space-y-4">
          <Input label="Full name" name="name" value={name} onChange={setName} icon={<HiOutlineUser />} error={errors.name} autoComplete="name" disabled={saving} />
          <Input label="Email" name="email" value={user.email} icon={<HiOutlineEnvelope />} hint="Your email is your login id and cannot be changed." disabled />
          <Input
            label="Mobile number"
            name="phone"
            value={phone}
            onChange={(v) => setPhone(v.replace(/\D/g, "").slice(0, 10))}
            icon={<HiOutlinePhone />}
            error={errors.phone}
            inputMode="numeric"
            maxLength={10}
            autoComplete="tel-national"
            disabled={saving}
          />
          <Notice msg={msg} />
          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 rounded-full bg-green-800 px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {saving ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  SAVING...
                </>
              ) : (
                "SAVE CHANGES"
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setMsg(null);
              }}
              disabled={saving}
              className="rounded-full border-2 border-gray-300 px-6 py-2.5 text-sm font-bold text-gray-600 transition-colors hover:bg-gray-100 disabled:opacity-60"
            >
              CANCEL
            </button>
          </div>
        </form>
      ) : (
        <>
          <ul className="mt-4 grid gap-4 sm:grid-cols-3">
            {[
              { icon: <HiOutlineUser />, label: "Full name", value: user.name },
              { icon: <HiOutlineEnvelope />, label: "Email", value: user.email },
              { icon: <HiOutlinePhone />, label: "Mobile number", value: `+91 ${user.phone}` },
            ].map((d) => (
              <motion.li
                key={d.label}
                whileHover={{ y: -6, scale: 1.03 }}
                transition={SPRING}
                className="rounded-2xl border border-green-100 bg-white p-5 shadow-sm transition-shadow hover:shadow-lg"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-green-50 text-xl text-green-700 ring-1 ring-green-200">{d.icon}</span>
                <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-green-900/60">{d.label}</p>
                <p className="mt-0.5 break-all text-sm font-semibold text-green-950">{d.value}</p>
              </motion.li>
            ))}
          </ul>
          <Notice msg={msg} />
        </>
      )}
    </motion.section>
  );
}

/* ---------- Change password ---------- */
function PasswordCard() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<{ current?: string; next?: string; confirm?: string }>({});
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  const reset = () => {
    setCurrent("");
    setNext("");
    setConfirm("");
    setShow(false);
    setErrors({});
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const found: { current?: string; next?: string; confirm?: string } = {};
    if (!current) found.current = "Enter your current password";
    if (!next) found.next = "Enter a new password";
    else if (!isStrongPassword(next)) found.next = "Password must meet all the requirements below";
    else if (next === current) found.next = "The new password must be different from the current password";
    if (!confirm || confirm !== next) found.confirm = "Passwords do not match";
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    const res = await changePassword(current, next);
    setSaving(false);

    if (!res.ok) {
      setErrors({ current: res.fields?.currentPassword, next: res.fields?.newPassword });
      setMsg({ kind: "error", text: res.error });
      return;
    }
    reset();
    setOpen(false);
    setMsg({ kind: "ok", text: "Password changed. You stay logged in on this device; every other device has been logged out." });
  };

  const eye = (
    <button
      type="button"
      onClick={() => setShow((s) => !s)}
      aria-label={show ? "Hide passwords" : "Show passwords"}
      className="rounded-full p-1 text-lg text-green-800/70 transition hover:text-green-900"
    >
      {show ? <HiOutlineEyeSlash /> : <HiOutlineEye />}
    </button>
  );

  return (
    <motion.section variants={rise} className={`mt-6 ${card}`} aria-labelledby="password-heading">
      <div className="flex items-center justify-between gap-3">
        <h2 id="password-heading" className="font-bold text-green-950">
          Password
        </h2>
        {!open && (
          <button
            type="button"
            onClick={() => {
              setMsg(null);
              setOpen(true);
            }}
            className="flex items-center gap-1.5 rounded-full border-2 border-green-800 px-4 py-1.5 text-xs font-bold text-green-800 transition-colors hover:bg-green-800 hover:text-white"
          >
            <HiOutlineLockClosed size={16} />
            CHANGE PASSWORD
          </button>
        )}
      </div>

      {open ? (
        <form onSubmit={submit} noValidate className="mt-4 space-y-4">
          <Input
            label="Current password"
            name="currentPassword"
            type={show ? "text" : "password"}
            value={current}
            onChange={setCurrent}
            icon={<HiOutlineLockClosed />}
            error={errors.current}
            autoComplete="current-password"
            disabled={saving}
            right={eye}
          />
          <div>
            <Input
              label="New password"
              name="newPassword"
              type={show ? "text" : "password"}
              value={next}
              onChange={setNext}
              icon={<HiOutlineLockClosed />}
              error={errors.next}
              autoComplete="new-password"
              disabled={saving}
            />
            {next && (
              <ul className="mt-3 grid gap-1.5 sm:grid-cols-2" aria-label="Password requirements">
                {PASSWORD_RULES.map((rule) => {
                  const pass = rule.test(next);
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
          <Input
            label="Confirm new password"
            name="confirmPassword"
            type={show ? "text" : "password"}
            value={confirm}
            onChange={setConfirm}
            icon={<HiOutlineLockClosed />}
            error={errors.confirm}
            autoComplete="new-password"
            disabled={saving}
          />
          <Notice msg={msg} />
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 rounded-full bg-green-800 px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {saving ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  UPDATING...
                </>
              ) : (
                "UPDATE PASSWORD"
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                reset();
                setMsg(null);
                setOpen(false);
              }}
              disabled={saving}
              className="rounded-full border-2 border-gray-300 px-6 py-2.5 text-sm font-bold text-gray-600 transition-colors hover:bg-gray-100 disabled:opacity-60"
            >
              CANCEL
            </button>
            <Link href="/forgot-password" className="text-xs font-semibold text-green-700 underline-offset-2 hover:underline">
              Forgot your current password?
            </Link>
          </div>
        </form>
      ) : (
        <>
          <p className="mt-3 text-sm text-green-900/70">Use a strong password that you do not use anywhere else.</p>
          <Notice msg={msg} />
        </>
      )}
    </motion.section>
  );
}

/* ---------- Page ---------- */
export default function ProfileView() {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false); // true after LOG OUT: do not send the customer to the login page
  const { user, ready } = useRequireAuth("/profile", !leaving);

  const handleLogout = () => {
    setLeaving(true);
    logoutUser(); // browser forgets the login + the server kills the token
    router.push("/");
  };

  // Check ho raha hai, ya login page par bheja ja raha hai
  if (!ready || !user) {
    return (
      <main className="relative flex min-h-[60vh] items-center justify-center overflow-hidden">
        <SectionBg />
        <span className="relative h-8 w-8 animate-spin rounded-full border-4 border-green-200 border-t-green-700" />
      </main>
    );
  }

  return (
    <main className="relative overflow-hidden py-12 md:py-16">
      <SectionBg />

      <motion.div variants={stagger} initial="hidden" animate="show" className="relative mx-auto max-w-3xl px-4">
        {/* Top card */}
        <motion.div
          variants={rise}
          className="flex flex-col items-center gap-4 rounded-3xl border border-white bg-white/90 p-8 text-center shadow-xl backdrop-blur-sm sm:flex-row sm:text-left"
        >
          <motion.div
            whileHover={{ rotate: 360, scale: 1.08 }}
            transition={{ duration: 0.7 }}
            className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-green-700 to-emerald-500 text-4xl font-bold text-white shadow-lg"
          >
            {user.name.charAt(0).toUpperCase()}
          </motion.div>

          <div className="flex-1">
            <p className="text-sm font-semibold text-green-700">Welcome back</p>
            <h1 className="text-2xl font-bold text-green-950 md:text-3xl">{user.name}</h1>
            <p className="mt-1 break-all text-sm text-green-900/70">{user.email}</p>
          </div>

          <motion.button
            onClick={handleLogout}
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.95 }}
            transition={SPRING}
            className="flex items-center gap-2 rounded-full border-2 border-red-200 bg-white px-5 py-2.5 text-sm font-bold text-red-600 transition-colors hover:bg-red-600 hover:text-white"
          >
            <HiOutlineArrowRightOnRectangle size={18} />
            LOG OUT
          </motion.button>
        </motion.div>

        {/* Details (edit) + password */}
        <ProfileCard user={user} />
        <PasswordCard />

        {/* Quick links */}
        <motion.div variants={rise} className={`mt-6 ${card}`}>
          <h2 className="font-bold text-green-950">Quick links</h2>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/cart"
              className="flex items-center gap-2 rounded-full bg-green-800 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-green-700"
            >
              <HiOutlineShoppingBag size={18} />
              MY CART
            </Link>
            <Link
              href="/"
              className="rounded-full border-2 border-green-800 px-5 py-2.5 text-sm font-bold text-green-800 transition-colors hover:bg-green-800 hover:text-white"
            >
              CONTINUE SHOPPING
            </Link>
          </div>
        </motion.div>
      </motion.div>
    </main>
  );
}