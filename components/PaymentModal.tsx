// FILE PATH: components/PaymentModal.tsx
"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { HiCheck, HiOutlineBanknotes, HiOutlineCreditCard, HiOutlineMapPin, HiOutlineXMark } from "react-icons/hi2";
import type { Address } from "@/hooks/useAddresses";

/**
 * "Choose payment method" popup of the checkout.
 * Right now only Cash on Delivery is available (the server accepts only that). Online payment shows as "Coming soon".
 * PLACE ORDER calls onPlace(): the parent sends the order to the server and tells us how it went.
 * If it fails, the reason is shown here and the customer can try again; the popup closes only when the order is placed.
 */

export type PlaceResult = { ok: true } | { ok: false; error: string };

const EASE = [0.22, 1, 0.36, 1] as const;
const SPRING = { type: "spring" as const, stiffness: 400, damping: 17 };

const money = (n: number) =>
  `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

type Props = {
  total: number;
  count: number;
  address: Address;
  onClose: () => void;
  onPlace: () => Promise<PlaceResult>;
};

export default function PaymentModal({ total, count, address, onClose, onPlace }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Escape closes it (not while the order is being placed). The page behind does not scroll.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [loading, onClose]);

  const handlePlace = async () => {
    if (loading) return; // a second click while the first is still running
    setLoading(true);
    setError("");
    const res = await onPlace();
    // On success the parent closes this popup. On failure we stay open and show why.
    if (!res.ok) {
      setError(res.error);
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={() => !loading && onClose()}
      className="fixed inset-0 z-60 flex items-end justify-center bg-black/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Choose payment method"
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, y: 60, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 40 }}
        transition={{ duration: 0.35, ease: EASE }}
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-green-950">Choose payment method</h2>
            <p className="mt-0.5 text-sm text-green-900/70">
              {count} {count === 1 ? "item" : "items"} · <span className="font-bold text-green-950">{money(total)}</span>
            </p>
          </div>
          <motion.button
            onClick={onClose}
            disabled={loading}
            aria-label="Close"
            whileHover={{ scale: 1.15, rotate: 90 }}
            whileTap={{ scale: 0.9 }}
            transition={SPRING}
            className="rounded-full p-2 text-gray-500 hover:bg-gray-100 disabled:opacity-40"
          >
            <HiOutlineXMark size={22} />
          </motion.button>
        </div>

        {/* Where it goes */}
        <p className="mt-4 flex items-start gap-2 rounded-xl bg-green-50 p-3 text-xs text-green-900/80">
          <HiOutlineMapPin className="mt-0.5 shrink-0 text-green-700" size={16} />
          <span>
            <span className="font-bold text-green-950">Deliver to:</span> {address.fullName}, {address.line1}
            {address.line2 ? `, ${address.line2}` : ""}, {address.city}, {address.state} - {address.pincode}. Mobile: {address.phone}
          </span>
        </p>

        {/* Options */}
        <div role="radiogroup" aria-label="Payment method" className="mt-5 space-y-3">
          <div
            role="radio"
            aria-checked="true"
            className="flex w-full items-center gap-3 rounded-2xl border-2 border-green-700 bg-green-50 p-4 text-left"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-green-700 text-2xl text-white">
              <HiOutlineBanknotes />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-green-950">Cash on Delivery</span>
              <span className="block text-xs text-green-900/70">Pay in cash when your order arrives</span>
            </span>
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-green-700 bg-green-700 text-white">
              <HiCheck size={12} />
            </span>
          </div>

          <div
            role="radio"
            aria-checked="false"
            aria-disabled="true"
            className="flex w-full cursor-not-allowed items-center gap-3 rounded-2xl border-2 border-gray-200 bg-gray-50 p-4 text-left opacity-70"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gray-200 text-2xl text-gray-500">
              <HiOutlineCreditCard />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-gray-700">Online Payment</span>
              <span className="block text-xs text-gray-500">UPI, Card or Net Banking</span>
            </span>
            <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-700">Coming soon</span>
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            {error}
          </p>
        )}

        {/* Place order */}
        <motion.button
          onClick={() => void handlePlace()}
          disabled={loading}
          whileHover={loading ? undefined : { scale: 1.03 }}
          whileTap={loading ? undefined : { scale: 0.97 }}
          transition={SPRING}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-green-800 py-3.5 text-sm font-bold text-white shadow-lg transition-colors hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {loading ? (
            <>
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              PLACING ORDER...
            </>
          ) : (
            `PLACE ORDER · ${money(total)}`
          )}
        </motion.button>

        <p className="mt-3 text-center text-xs text-green-900/60">You pay {money(total)} in cash when the order is delivered.</p>
      </motion.div>
    </motion.div>
  );
}