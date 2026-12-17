"use client";

/**
 * FILE PATH: components/admin/ExperienceAdmin.tsx
 * Page: /admin/experience  (website ka "The Brand Experience" section)
 *
 * Real API: /api/admin/experience
 */
import CrudList from "./CrudList";

type ExperienceItem = { id: string; emoji: string; title: string; text: string; position: number };

export default function ExperienceAdmin() {
  return (
    <CrudList<ExperienceItem>
      endpoint="/api/admin/experience"
      listKey="cards"
      title="Brand Experience"
      subtitle='Cards shown in "The Brand Experience" section of the home page. Use arrows to change the order.'
      singular="card"
      emptyText="No brand experience cards yet."
      reorderable
      fields={[
        { key: "emoji", label: "Emoji", type: "text", required: true, placeholder: "🌱" },
        { key: "title", label: "Title", type: "text", required: true, placeholder: "e.g. Source To Table" },
        { key: "text", label: "Description", type: "textarea", required: true, placeholder: "One or two lines about this point" },
      ]}
      blank={() => ({ emoji: "", title: "", text: "" })}
      describe={(x) => ({ title: x.title, subtitle: x.text, emoji: x.emoji })}
      toBody={(d) => ({
        emoji: String(d.emoji ?? ""),
        title: String(d.title ?? ""),
        text: String(d.text ?? ""),
      })}
    />
  );
}