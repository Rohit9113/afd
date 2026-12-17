/**
 * FILE PATH: components/admin/adminMenu.ts
 *
 * Admin sidebar ke saare menu yahan hain.
 * Naya menu chahiye to yahan ek line jodo (aur uska page app/admin/(panel)/<naam>/page.tsx me banao).
 * superOnly: true ho to wo menu sirf SuperAdmin ko dikhta hai (Manager ko nahi).
 */

import type { IconType } from "react-icons";
import {
  HiOutlineChatBubbleLeftRight,
  HiOutlineClipboardDocumentList,
  HiOutlineCog6Tooth,
  HiOutlineCube,
  HiOutlineDocumentText,
  HiOutlineEnvelope,
  HiOutlineMegaphone,
  HiOutlinePhone,
  HiOutlineSparkles,
  HiOutlineSquares2X2,
  HiOutlineTag,
  HiOutlineUserGroup,
  HiOutlineUsers,
} from "react-icons/hi2";

export type AdminMenuItem = {
  label: string;
  href: string;
  icon: IconType;
  superOnly?: boolean;
};

export const ADMIN_MENU: AdminMenuItem[] = [
  { label: "Dashboard", href: "/admin/dashboard", icon: HiOutlineSquares2X2 },
  { label: "Products", href: "/admin/products", icon: HiOutlineCube },
  { label: "Product Types", href: "/admin/categories", icon: HiOutlineTag },
  { label: "Orders", href: "/admin/orders", icon: HiOutlineClipboardDocumentList },
  { label: "Customers", href: "/admin/customers", icon: HiOutlineUsers },
  { label: "Brand Experience", href: "/admin/experience", icon: HiOutlineSparkles },
  { label: "Reviews", href: "/admin/reviews", icon: HiOutlineChatBubbleLeftRight },
  { label: "About Page", href: "/admin/about", icon: HiOutlineDocumentText },
  { label: "Contact Page", href: "/admin/contact", icon: HiOutlinePhone },
  { label: "Announcement Bar", href: "/admin/announcements", icon: HiOutlineMegaphone },
  { label: "Newsletter", href: "/admin/newsletter", icon: HiOutlineEnvelope },
  { label: "Managers", href: "/admin/managers", icon: HiOutlineUserGroup, superOnly: true },
  { label: "Settings", href: "/admin/settings", icon: HiOutlineCog6Tooth },
];