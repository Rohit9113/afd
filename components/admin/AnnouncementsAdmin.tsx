"use client";

/**
 * FILE PATH: components/admin/AnnouncementsAdmin.tsx
 * Page: /admin/announcements  (website ke sabse upar ki hari announcement bar)
 *
 * Real API: /api/admin/announcements
 */
import CrudList from "./CrudList";

type AnnouncementItem = { id: string; text: string; href: string; active: boolean; position: number };

export default function AnnouncementsAdmin() {
  return (
    <CrudList<AnnouncementItem>
      endpoint="/api/admin/announcements"
      listKey="announcements"
      title="Announcement Bar"
      subtitle="Messages that slide at the top of the website. Turn one off to hide it without deleting."
      singular="message"
      emptyText="No messages. The announcement bar is hidden on the website."
      reorderable
      fields={[
        { key: "text", label: "Message", type: "text", required: true, placeholder: "🚚 Free Shipping on orders above ₹499" },
        { key: "href", label: "Opens when clicked", type: "text", placeholder: "/collections/all", hint: "A page of your site, e.g. /collections/all, or an https link" },
        { key: "active", label: "Show on website", type: "toggle" },
      ]}
      blank={() => ({ text: "", href: "/collections/all", active: true })}
      describe={(a) => ({ title: a.text, subtitle: `Link: ${a.href}`, badge: a.active ? undefined : "Hidden", emoji: "📢", off: !a.active })}
      toBody={(d) => ({
        text: String(d.text ?? ""),
        href: String(d.href ?? "") || "/",
        active: !!d.active,
      })}
    />
  );
}