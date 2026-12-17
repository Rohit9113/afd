// FILE PATH: components/WishlistView.tsx
"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { HiCheck, HiOutlineArrowRight, HiOutlineShoppingBag, HiOutlineTrash } from "react-icons/hi2";
import { useRequireAuth } from "@/hooks/useAuth";
import { addToCart } from "@/data/cart";
import { useWishlistProducts } from "@/hooks/useWishlistProducts";
import type { Product } from "@/data/products";
import SectionBg from "./SectionBg";

const EASE = [0.22, 1, 0.36, 1] as const;
const SPRING = { type: "spring" as const, stiffness: 400, damping: 17 };
const MotionLink = motion.create(Link);

const money = (n: number) =>
  `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/* ---------- Ek saved product ---------- */
function WishCard({ p, onRemove }: { p: Product; onRemove: (id: string) => Promise<{ ok: boolean; error?: string }> }) {
  const [imgFailed, setImgFailed] = useState(false);
  const [added, setAdded] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState("");

  const soldOut = p.inStock === false;
  const showImage = p.image && !imgFailed;
  const discount = p.oldPrice && p.oldPrice > p.price ? Math.round(((p.oldPrice - p.price) / p.oldPrice) * 100) : 0;

  const handleAdd = () => {
    const ok = addToCart(
      { id: p.id, name: p.name, price: p.price, oldPrice: p.oldPrice, size: p.size, emoji: p.emoji, color: p.color, image: p.image, rating: p.rating },
      1
    );
    if (!ok) return;
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
  };

  const handleRemove = async () => {
    if (removing) return;
    setRemoving(true);
    setError("");
    const res = await onRemove(p.id);
    if (!res.ok) {
      setRemoving(false);
      setError(res.error || "Could not remove.");
    }
  };

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.92 }}
      transition={{ duration: 0.3, ease: EASE }}
      className="flex flex-col overflow-hidden rounded-2xl border border-white bg-white/90 shadow-md backdrop-blur-sm"
    >
      <div className={`relative flex aspect-square items-center justify-center ${p.color}`}>
        {showImage ? (
          <Image
            src={p.image!}
            alt={p.name}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            onError={() => setImgFailed(true)}
            className={`object-contain p-4 ${soldOut ? "opacity-50 grayscale" : ""}`}
          />
        ) : (
          <span className="text-7xl">{p.emoji}</span>
        )}

        {soldOut && (
          <span className="absolute left-3 top-3 rounded-full bg-gray-800 px-3 py-1 text-xs font-bold text-white">
            Sold out
          </span>
        )}
        {!soldOut && p.lowStock && (
          <span className="absolute left-3 top-3 rounded-full bg-amber-500 px-3 py-1 text-xs font-bold text-white">
            Few left
          </span>
        )}

        <motion.button
          onClick={handleRemove}
          disabled={removing}
          aria-label={`Remove ${p.name} from wishlist`}
          whileHover={{ scale: 1.15 }}
          whileTap={{ scale: 0.85 }}
          transition={SPRING}
          className="absolute right-3 top-3 rounded-full bg-white/90 p-2 text-gray-500 shadow transition-colors hover:text-red-600 disabled:opacity-50"
        >
          <HiOutlineTrash size={18} />
        </motion.button>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 text-sm font-semibold text-green-950 md:text-base">{p.name}</h3>
        {p.size && <p className="mt-0.5 text-xs text-green-900/70">{p.size}</p>}

        <div className="mt-2 flex flex-wrap items-baseline gap-2">
          <span className="text-lg font-bold text-green-950">{money(p.price)}</span>
          {p.oldPrice && p.oldPrice > p.price && (
            <>
              <span className="text-xs text-gray-400 line-through">{money(p.oldPrice)}</span>
              <span className="text-xs font-bold text-green-700">{discount}% off</span>
            </>
          )}
        </div>

        {error && (
          <p role="alert" className="mt-2 text-xs font-semibold text-red-600">
            {error}
          </p>
        )}

        <motion.button
          onClick={handleAdd}
          disabled={soldOut}
          whileHover={soldOut ? undefined : { scale: 1.03 }}
          whileTap={soldOut ? undefined : { scale: 0.97 }}
          transition={SPRING}
          className={`mt-auto flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-xs font-bold text-white transition-colors disabled:cursor-not-allowed disabled:bg-gray-300 ${
            added ? "bg-emerald-500" : "bg-green-800 hover:bg-green-700"
          }`}
          style={{ marginTop: "1rem" }}
        >
          {added ? <HiCheck size={14} /> : <HiOutlineShoppingBag size={14} />}
          {soldOut ? "SOLD OUT" : added ? "ADDED TO CART" : "ADD TO CART"}
        </motion.button>
      </div>
    </motion.li>
  );
}

function CardSkeleton() {
  return (
    <li className="animate-pulse overflow-hidden rounded-2xl border border-white bg-white/90 shadow-md">
      <div className="aspect-square bg-green-50" />
      <div className="space-y-2 p-4">
        <div className="h-4 w-3/4 rounded bg-green-100" />
        <div className="h-3 w-1/3 rounded bg-green-50" />
        <div className="h-9 rounded-full bg-green-100" />
      </div>
    </li>
  );
}

/* ---------- Wishlist page ---------- */
export default function WishlistView() {
  const { user, ready } = useRequireAuth("/wishlist");
  const { status, products, max, error, reload, remove } = useWishlistProducts();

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

      <div className="relative mx-auto max-w-6xl px-4">
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE }}
          className="text-3xl font-bold text-green-950"
        >
          My Wishlist
          {status === "ready" && products.length > 0 && (
            <span className="ml-2 text-lg font-medium text-green-900/60">
              ({products.length}
              {max > 0 ? ` / ${max}` : ""} saved)
            </span>
          )}
        </motion.h1>

        {status === "error" && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700">
            <span>{error || "Could not load your wishlist."}</span>
            <button
              onClick={reload}
              className="rounded-full bg-red-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-red-700"
            >
              TRY AGAIN
            </button>
          </div>
        )}

        {status === "loading" && (
          <ul className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <CardSkeleton key={i} />
            ))}
          </ul>
        )}

        {status === "ready" && products.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.6, ease: EASE }}
            className="mx-auto mt-8 max-w-2xl rounded-3xl border border-white bg-white/90 p-10 text-center shadow-xl backdrop-blur-sm"
          >
            <motion.div
              animate={{ scale: [1, 1.12, 1] }}
              transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
              className="text-7xl"
            >
              ❤️
            </motion.div>
            <h2 className="mt-4 text-xl font-bold text-green-950">Your wishlist is empty</h2>
            <p className="mt-1 text-sm text-green-900/70">Tap the heart on any product to save it here.</p>

            <MotionLink
              href="/"
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.95 }}
              transition={SPRING}
              className="group mt-6 inline-flex items-center gap-2 rounded-full bg-green-800 px-8 py-3 text-sm font-bold text-white shadow-lg transition-colors hover:bg-green-700"
            >
              START SHOPPING
              <HiOutlineArrowRight className="transition-transform group-hover:translate-x-1" />
            </MotionLink>
          </motion.div>
        )}

        {status === "ready" && products.length > 0 && (
          <ul className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            <AnimatePresence mode="popLayout">
              {products.map((p) => (
                <WishCard key={p.id} p={p} onRemove={remove} />
              ))}
            </AnimatePresence>
          </ul>
        )}
      </div>
    </main>
  );
}