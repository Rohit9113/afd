// FILE PATH: components/CartView.tsx
"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, type Variants } from "motion/react";
import { HiCheck, HiMinus, HiOutlineArrowRight, HiOutlineTrash, HiPlus } from "react-icons/hi2";
import { useRequireAuth } from "@/hooks/useAuth";
import { useCart } from "@/hooks/useCart";
import { MAX_QTY, type CartItem } from "@/data/cart";
import { assetUrl, callApi } from "@/lib/api";
import { refreshOrders } from "@/hooks/useOrders";
import { isProductId, useCartQuote, type QuoteLine } from "@/hooks/useCartQuote";
import type { Address } from "@/hooks/useAddresses";
import AddressPicker from "./AddressPicker";
import OrdersSection from "./OrdersSection";
import PaymentModal, { type PlaceResult } from "./PaymentModal";
import SectionBg from "./SectionBg";

const EASE = [0.22, 1, 0.36, 1] as const;
const SPRING = { type: "spring" as const, stiffness: 400, damping: 17 };
const MotionLink = motion.create(Link);

const money = (n: number) =>
  `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
};

type PlacedOrder = {
  orderNumber: string;
  total: number;
  count: number;
  paymentLabel: string;
  paid: boolean;
};

/* ---------- Ek cart item ---------- */
function CartRow({
  item,
  line,
  onQty,
  onRemove,
}: {
  item: CartItem;
  line?: QuoteLine;
  onQty: (qty: number) => void;
  onRemove: () => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  // Server ka data (naam, price, image) local data se upar rehta hai
  const name = line?.name || item.name;
  const price = typeof line?.price === "number" ? line.price : item.price;
  const imageSrc = line?.image ? assetUrl(line.image) : item.image;
  const showImage = imageSrc && !imgFailed;

  const unavailable = line?.issue === "unavailable";
  const outOfStock = line?.issue === "out_of_stock";
  const limited = line?.issue === "limited_stock";
  const blocked = unavailable || outOfStock;

  const issueMsg = unavailable
    ? "This product is no longer available. Please remove it."
    : outOfStock
      ? "Out of stock. Please remove it to continue."
      : limited
        ? `Only ${line?.availableQty ?? 0} left in stock. Reduce the quantity.`
        : "";

  const maxQty = limited && typeof line?.availableQty === "number" ? Math.max(1, line.availableQty) : MAX_QTY;

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -60, scale: 0.95 }}
      transition={{ duration: 0.3, ease: EASE }}
      className={`flex gap-4 rounded-2xl border bg-white/90 p-4 shadow-md backdrop-blur-sm ${issueMsg ? "border-amber-300" : "border-white"
        }`}
    >
      <div className={`relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl ${item.color}`}>
        {showImage ? (
          <Image
            src={imageSrc!}
            alt={name}
            fill
            sizes="96px"
            onError={() => setImgFailed(true)}
            className={`object-contain p-2 ${blocked ? "opacity-50 grayscale" : ""}`}
          />
        ) : (
          <span className="text-5xl">{item.emoji}</span>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="line-clamp-2 text-sm font-semibold text-green-950 md:text-base">{name}</h3>
            <p className="mt-0.5 text-xs text-green-900/70">{item.size}</p>
            {issueMsg && <p className="mt-1 text-xs font-semibold text-amber-600">{issueMsg}</p>}
          </div>

          <motion.button
            onClick={onRemove}
            aria-label={`Remove ${name}`}
            whileHover={{ scale: 1.2 }}
            whileTap={{ scale: 0.85 }}
            transition={SPRING}
            className="shrink-0 rounded-full p-2 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600"
          >
            <HiOutlineTrash size={18} />
          </motion.button>
        </div>

        <div className="mt-auto flex flex-wrap items-end justify-between gap-2 pt-3">
          <div className="flex items-center rounded-full border border-green-200 bg-white">
            <motion.button
              whileHover={{ scale: 1.2 }}
              whileTap={{ scale: 0.8 }}
              onClick={() => onQty(item.qty - 1)}
              aria-label="Decrease quantity"
              className="px-3 py-2 text-green-900 hover:text-green-600"
            >
              <HiMinus size={14} />
            </motion.button>

            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={item.qty}
                initial={{ y: -10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 10, opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="w-6 text-center text-sm font-semibold text-black"
              >
                {item.qty}
              </motion.span>
            </AnimatePresence>

            <motion.button
              whileHover={item.qty >= maxQty ? undefined : { scale: 1.2 }}
              whileTap={item.qty >= maxQty ? undefined : { scale: 0.8 }}
              onClick={() => onQty(item.qty + 1)}
              disabled={item.qty >= maxQty || blocked}
              aria-label="Increase quantity"
              className="px-3 py-2 text-green-900 hover:text-green-600 disabled:cursor-not-allowed disabled:opacity-30"
            >
              <HiPlus size={14} />
            </motion.button>
          </div>

          <div className="text-right">
            <p className="text-lg font-bold text-black">{money(price * item.qty)}</p>
            {item.qty > 1 && <p className="text-xs text-green-900/60">{money(price)} each</p>}
          </div>
        </div>
      </div>
    </motion.li>
  );
}

/* ---------- Cart page ---------- */
export default function CartView() {
  const { user, ready } = useRequireAuth("/cart");
  const { items, setQty, remove, clear } = useCart();

  // Purane demo products (jinki id real Mongo id nahi hai) cart se hata do
  useEffect(() => {
    for (const i of items) if (!isProductId(i.id)) remove(i.id);
  }, [items, remove]);

  // Price, discount, shipping aur stock server batata hai
  const { quote, status: quoteStatus, retry } = useCartQuote(items);
  const summary = quote?.summary;
  const pricing = quoteStatus === "loading";

  const count = summary?.count ?? items.reduce((n, i) => n + i.qty, 0);
  const subtotal = summary?.subtotal ?? 0;
  const savings = summary?.savings ?? 0;
  const shipping = summary?.shipping ?? 0;
  const total = summary?.total ?? 0;

  const lineOf = (id: string): QuoteLine | undefined => quote?.items?.find((l: QuoteLine) => l.id === id);

  const [address, setAddress] = useState<Address | null>(null);
  const [pickerKey, setPickerKey] = useState(0);
  const [showPay, setShowPay] = useState(false);
  const [order, setOrder] = useState<PlacedOrder | null>(null);
  const [notice, setNotice] = useState("");

  const canCheckout = quoteStatus === "ready" && !!quote?.canCheckout && !!address;

  // Real order: POST /api/users/orders (sirf COD abhi enabled hai)
  const placeOrder = async (): Promise<PlaceResult> => {
    if (!user || !address) return { ok: false, error: "Please choose a delivery address." };

    const res = await callApi<{ order?: { orderNumber?: string; total?: number } }>("/api/users/orders", {
      method: "POST",
      token: user.token,
      body: {
        items: items.map((i) => ({ id: i.id, qty: i.qty })),
        addressId: address.id,
        paymentMethod: "cod",
      },
    });

    if (res.ok) {
      setOrder({
        orderNumber: res.data?.order?.orderNumber ?? "—",
        total: res.data?.order?.total ?? total,
        count,
        paymentLabel: "Cash on Delivery",
        paid: false,
      });
      clear();
      refreshOrders(); // "My Orders" mein naya order turant dikhe
      setShowPay(false);
      return { ok: true };
    }

    // Stock ya price badal gaya: popup band karo, cart dobara check karo
    if (res.status === 409) {
      setShowPay(false);
      retry();
      setNotice(res.error || "Your cart changed (stock or price). Please review it and try again.");
      return { ok: false, error: res.error || "Cart changed." };
    }

    // Address server par nahi mila
    const fields = (res.data as { fields?: Record<string, string> } | null)?.fields;
    if (res.status === 404 && fields?.addressId) {
      setShowPay(false);
      setAddress(null);
      setPickerKey((k) => k + 1);
      setNotice("That address was not found. Please choose another one.");
      return { ok: false, error: "Address not found." };
    }

    return { ok: false, error: res.error || "Could not place the order. Please try again." };
  };

  const scrollToOrders = () =>
    document.getElementById("orders")?.scrollIntoView({ behavior: "smooth", block: "start" });

  // Check ho raha hai, ya login page par bheja ja raha hai
  if (!ready || !user) {
    return (
      <main className="relative flex min-h-[60vh] items-center justify-center overflow-hidden">
        <SectionBg />
        <span className="relative h-8 w-8 animate-spin rounded-full border-4 border-green-200 border-t-green-700" />
      </main>
    );
  }

  // Free shipping progress: limit admin ke Settings se aati hai (server ke summary me)
  const freeMin = summary?.freeShippingMin ?? 0;
  const progress = freeMin > 0 ? Math.min(100, (subtotal / freeMin) * 100) : 100;
  const remaining = summary?.amountForFreeShipping ?? Math.max(0, freeMin - subtotal);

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
          {user.name.split(" ")[0]}&apos;s Cart
          {items.length > 0 && (
            <span className="ml-2 text-lg font-medium text-green-900/60">
              ({count} {count === 1 ? "item" : "items"})
            </span>
          )}
        </motion.h1>

        <AnimatePresence mode="wait">
          {/* ---------- Order placed ---------- */}
          {order ? (
            <motion.div
              key="order"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              className="mx-auto mt-8 max-w-lg rounded-3xl border border-white bg-white/90 p-10 text-center shadow-xl backdrop-blur-sm"
            >
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 300, damping: 14, delay: 0.1 }}
                className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-green-700 text-4xl text-white shadow-lg"
              >
                <HiCheck />
              </motion.div>

              <h2 className="mt-6 text-2xl font-bold text-green-950">Order placed!</h2>
              <p className="mt-2 text-sm text-green-900/70">
                Order <span className="font-bold text-green-950">{order.orderNumber}</span> · {order.count}{" "}
                {order.count === 1 ? "item" : "items"}
              </p>

              <div className="mt-5 rounded-2xl bg-green-50 p-4 text-left text-sm">
                <dl className="space-y-2">
                  <div className="flex justify-between gap-4">
                    <dt className="text-green-900/70">Payment method</dt>
                    <dd className="text-right font-semibold text-green-950">{order.paymentLabel}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-green-900/70">{order.paid ? "Amount paid" : "Pay on delivery"}</dt>
                    <dd className="font-extrabold text-green-950">{money(order.total)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-green-900/70">Status</dt>
                    <dd className={`font-bold ${order.paid ? "text-green-700" : "text-amber-600"}`}>
                      {order.paid ? "Paid ✓" : "Payment pending (COD)"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-green-900/70">Estimated delivery</dt>
                    <dd className="font-semibold text-green-950">3-5 days</dd>
                  </div>
                </dl>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <motion.button
                  onClick={scrollToOrders}
                  whileHover={{ scale: 1.06 }}
                  whileTap={{ scale: 0.95 }}
                  transition={SPRING}
                  className="rounded-full bg-green-800 px-7 py-3 text-sm font-bold text-white shadow-lg hover:bg-green-700"
                >
                  TRACK ORDER
                </motion.button>
                <MotionLink
                  href="/"
                  whileHover={{ scale: 1.06 }}
                  whileTap={{ scale: 0.95 }}
                  transition={SPRING}
                  className="rounded-full border-2 border-green-800 px-7 py-3 text-sm font-bold text-green-800 hover:bg-green-800 hover:text-white"
                >
                  CONTINUE SHOPPING
                </MotionLink>
              </div>

              <button
                onClick={() => setOrder(null)}
                className="mt-4 text-xs font-semibold text-green-900/60 underline-offset-2 hover:underline"
              >
                Close
              </button>
            </motion.div>
          ) : items.length === 0 ? (
            /* ---------- Empty cart ---------- */
            <motion.div
              key="empty"
              initial={{ opacity: 0, y: 30, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6, ease: EASE }}
              className="mx-auto mt-8 max-w-2xl rounded-3xl border border-white bg-white/90 p-10 text-center shadow-xl backdrop-blur-sm"
            >
              <motion.div
                animate={{ y: [0, -10, 0] }}
                transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                className="text-7xl"
              >
                🛒
              </motion.div>
              <h2 className="mt-4 text-xl font-bold text-green-950">Your cart is empty</h2>
              <p className="mt-1 text-sm text-green-900/70">Add some pure, traditional goodness to get started.</p>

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
          ) : (
            /* ---------- Cart with items ---------- */
            <motion.div key="cart" variants={fadeUp} initial="hidden" animate="show" className="mt-8 grid gap-6 lg:grid-cols-3">
              {/* Left: items */}
              <div className="lg:col-span-2">
                {notice && (
                  <div className="mb-4 flex items-start justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm font-semibold text-amber-800">
                    <span>{notice}</span>
                    <button
                      onClick={() => setNotice("")}
                      aria-label="Dismiss"
                      className="shrink-0 text-amber-700 hover:text-amber-900"
                    >
                      ✕
                    </button>
                  </div>
                )}

                {quoteStatus === "error" && (
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700">
                    <span>Could not load the latest prices. Please check your connection.</span>
                    <button
                      onClick={retry}
                      className="rounded-full bg-red-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-red-700"
                    >
                      TRY AGAIN
                    </button>
                  </div>
                )}

                {summary && (
                  <div className="mb-4 rounded-2xl border border-white bg-white/90 p-4 shadow-md backdrop-blur-sm">
                    <p className="text-sm font-semibold text-green-950">
                      {remaining > 0 ? (
                        <>
                          Add <span className="text-green-700">{money(remaining)}</span> more for{" "}
                          <span className="text-green-700">FREE shipping</span> 🚚
                        </>
                      ) : (
                        <>
                          🎉 You&apos;ve unlocked <span className="text-green-700">FREE shipping!</span>
                        </>
                      )}
                    </p>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-green-100">
                      <motion.div
                        initial={false}
                        animate={{ width: `${progress}%` }}
                        transition={{ duration: 0.6, ease: EASE }}
                        className="h-full rounded-full bg-linear-to-r from-green-600 to-amber-400"
                      />
                    </div>
                  </div>
                )}

                <ul className="space-y-4">
                  <AnimatePresence mode="popLayout">
                    {items.map((item) => (
                      <CartRow
                        key={item.id}
                        item={item}
                        line={lineOf(item.id)}
                        onQty={(q) => setQty(item.id, q)}
                        onRemove={() => remove(item.id)}
                      />
                    ))}
                  </AnimatePresence>
                </ul>

                <button
                  onClick={clear}
                  className="mt-4 text-sm font-semibold text-red-600 underline-offset-2 hover:underline"
                >
                  Clear cart
                </button>

                {/* Delivery address */}
                <AddressPicker key={pickerKey} selected={address} onSelect={setAddress} />
              </div>

              {/* Right: summary */}
              <aside className="h-fit rounded-3xl border border-white bg-white/90 p-6 shadow-xl backdrop-blur-sm lg:sticky lg:top-24">
                <h2 className="text-lg font-bold text-green-950">Order summary</h2>

                <dl className="mt-4 space-y-3 text-sm">
                  <div className="flex justify-between text-green-900/80">
                    <dt>
                      Subtotal ({count} {count === 1 ? "item" : "items"})
                    </dt>
                    <dd className="font-semibold text-green-950">{summary ? money(subtotal) : "…"}</dd>
                  </div>

                  {savings > 0 && (
                    <div className="flex justify-between text-green-700">
                      <dt>You save</dt>
                      <dd className="font-semibold">− {money(savings)}</dd>
                    </div>
                  )}

                  <div className="flex justify-between text-green-900/80">
                    <dt>Shipping</dt>
                    <dd className={`font-semibold ${summary && shipping === 0 ? "text-green-700" : "text-green-950"}`}>
                      {!summary ? "…" : shipping === 0 ? "FREE" : money(shipping)}
                    </dd>
                  </div>

                  <div className="flex justify-between border-t border-green-100 pt-3 text-base">
                    <dt className="font-bold text-green-950">Total</dt>
                    <dd className="text-xl font-extrabold text-green-950">{summary ? money(total) : "…"}</dd>
                  </div>
                </dl>

                {address ? (
                  <p className="mt-4 rounded-xl bg-green-50 p-3 text-xs text-green-900/80">
                    <span className="font-bold text-green-950">Deliver to:</span> {address.city} - {address.pincode}
                  </p>
                ) : (
                  <p className="mt-4 text-xs font-semibold text-amber-600">Choose a delivery address to continue.</p>
                )}

                <motion.button
                  onClick={() => setShowPay(true)}
                  disabled={!canCheckout || pricing}
                  whileHover={canCheckout && !pricing ? { scale: 1.03 } : undefined}
                  whileTap={canCheckout && !pricing ? { scale: 0.97 } : undefined}
                  transition={SPRING}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-green-800 py-3.5 text-sm font-bold text-white shadow-lg transition-colors hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  CHECKOUT
                  <HiOutlineArrowRight />
                </motion.button>

                <Link
                  href="/"
                  className="mt-3 block text-center text-sm font-semibold text-green-700 underline-offset-2 hover:underline"
                >
                  Continue shopping
                </Link>
              </aside>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ---------- My Orders (hamesha dikhta hai) ---------- */}
        <OrdersSection />
      </div>

      {/* ---------- Payment popup ---------- */}
      <AnimatePresence>
        {showPay && address && (
          <PaymentModal
            total={total}
            count={count}
            address={address}
            onClose={() => setShowPay(false)}
            onPlace={placeOrder}
          />
        )}
      </AnimatePresence>
    </main>
  );
}