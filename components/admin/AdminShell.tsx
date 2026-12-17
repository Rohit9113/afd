"use client";

/**
 * FILE PATH: components/admin/AdminShell.tsx
 * Isko use karta hai: app/admin/(panel)/layout.tsx
 *
 * Admin panel ka frame:
 *  - Login check (login nahi to /admin/login par bhejta hai)
 *  - Server se session check (token purana ho gaya to logout)
 *  - Left sidebar (role ke hisaab se menu + logout)
 *  - Top bar (sirf ye dikhata hai ki abhi kaun sa menu open hai)
 *  - Mobile par sidebar hamburger se khulta hai
 */

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { HiOutlineArrowRightOnRectangle, HiOutlineBars3 } from "react-icons/hi2";
import { useAdminSessionCheck, useRequireAdmin } from "@/hooks/useAdminAuth";
import { logoutAdmin } from "@/data/admin";
import { ADMIN_MENU, type AdminMenuItem } from "./adminMenu";

const SPRING = { type: "spring" as const, stiffness: 400, damping: 17 };

/* ---------- Sidebar (desktop + mobile dono me yahi use hota hai) ---------- */
function Sidebar({
  pathname,
  menu,
  adminName,
  adminEmail,
  adminRole,
  onNavigate,
  onLogout,
}: {
  pathname: string;
  menu: AdminMenuItem[];
  adminName: string;
  adminEmail: string;
  adminRole: string;
  onNavigate?: () => void;
  onLogout: () => void;
}) {
  return (
    <div className="flex h-full flex-col bg-green-950 text-green-50">
      {/* Logo */}
      <div className="flex items-center gap-3 border-b border-green-800 px-5 py-4">
        <span className="rounded-lg bg-white p-1.5">
          <Image src="/ambrand.jpeg" alt="AM Brand" width={120} height={40} className="h-8 w-auto object-contain" />
        </span>
        <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-amber-300">
          Admin
        </span>
      </div>

      {/* Menu */}
      <nav aria-label="Admin menu" className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="space-y-1">
          {menu.map((item) => {
            const active = pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                    active ? "text-white" : "text-green-200 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="admin-active-menu"
                      transition={{ type: "spring", stiffness: 500, damping: 35 }}
                      className="absolute inset-0 rounded-xl bg-green-700 shadow-md"
                    />
                  )}
                  <Icon size={20} className="relative" />
                  <span className="relative">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Admin + logout */}
      <div className="border-t border-green-800 p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-green-600 to-emerald-400 text-sm font-bold text-white">
            {adminName.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{adminName}</p>
            <p className="truncate text-xs text-green-300">{adminEmail}</p>
            {adminRole && (
              <span className="mt-1 inline-block rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-300">
                {adminRole}
              </span>
            )}
          </div>
        </div>

        <motion.button
          onClick={onLogout}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          transition={SPRING}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-full border border-red-300/40 py-2.5 text-sm font-bold text-red-300 transition-colors hover:bg-red-500 hover:text-white"
        >
          <HiOutlineArrowRightOnRectangle size={18} />
          LOG OUT
        </motion.button>
      </div>
    </div>
  );
}

/* ---------- Shell ---------- */
export default function AdminShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { admin, ready, isSuperAdmin } = useRequireAdmin();
  useAdminSessionCheck(); // token abhi bhi sahi hai? (dusri jagah login hua to yahan logout ho jayega)
  const [open, setOpen] = useState(false); // mobile sidebar

  // Manager ko SuperAdmin wale menu nahi dikhte
  const menu = ADMIN_MENU.filter((m) => !m.superOnly || isSuperAdmin);

  // Kaun sa menu open hai (topbar me yahi dikhega)
  const current = ADMIN_MENU.find((m) => pathname.startsWith(m.href));
  const CurrentIcon = current?.icon;

  // Escape dabane par mobile sidebar band
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Sidebar khula ho to peeche ka page scroll na ho
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const handleLogout = () => {
    logoutAdmin();
    router.replace("/admin/login");
  };

  // Check ho raha hai, ya login page par bheja ja raha hai.
  // IMPORTANT: yahan early return (spinner) nahi karna. Next.js 16 (Cache Components) ko
  // {children} hamesha render hona chahiye, warna "instant navigation" wala error aata hai.
  // Isliye page tree me rehta hai, bas upar spinner overlay aur `inert` laga rehta hai.
  const locked = !ready || !admin;

  const sidebarProps = {
    pathname,
    menu,
    adminName: admin?.name ?? "",
    adminEmail: admin?.email ?? "",
    adminRole: admin?.role ?? "",
    onLogout: handleLogout,
  };

  return (
    <>
      {/* Login check hone tak poori screen par spinner */}
      {locked && (
        <div className="fixed inset-0 z-100 flex items-center justify-center bg-green-50">
          <span className="h-8 w-8 animate-spin rounded-full border-4 border-green-200 border-t-green-700" />
        </div>
      )}

      <div inert={locked} aria-hidden={locked} className="min-h-screen bg-green-50/60">
        {/* ---------- Desktop sidebar ---------- */}
        <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 lg:block">
          <Sidebar {...sidebarProps} />
        </aside>

        {/* ---------- Mobile sidebar (drawer) ---------- */}
        <AnimatePresence>
          {open && (
            <>
              <motion.div
                key="overlay"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setOpen(false)}
                className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm lg:hidden"
              />
              <motion.aside
                key="drawer"
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] lg:hidden"
              >
                <Sidebar {...sidebarProps} onNavigate={() => setOpen(false)} />
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        {/* ---------- Right side: topbar + page ---------- */}
        <div className="lg:pl-64">
          {/* Topbar: sirf current menu ka naam */}
          <header className="sticky top-0 z-30 flex items-center gap-3 border-b bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
            <button
              onClick={() => setOpen(true)}
              aria-label="Open menu"
              className="rounded-full p-2 text-green-950 transition-colors hover:bg-green-50 lg:hidden"
            >
              <HiOutlineBars3 size={24} />
            </button>

            <AnimatePresence mode="wait" initial={false}>
              <motion.h1
                key={current?.href ?? "none"}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
                className="flex items-center gap-2 text-lg font-bold text-green-950"
              >
                {CurrentIcon && <CurrentIcon size={22} className="text-green-700" />}
                {current?.label ?? "Admin"}
              </motion.h1>
            </AnimatePresence>
          </header>

          <main className="p-4 sm:p-6">{children}</main>
        </div>
      </div>
    </>
  );
}