"use client";

/**
 * FILE PATH: components/admin/ReviewsAdmin.tsx
 * Page: /admin/reviews  (website ka "Loved By Our Customers" section)
 *
 * Real API: /api/admin/reviews
 */
import CrudList from "./CrudList";

type ReviewItem = { id: string; title: string; text: string; name: string; product: string; position: number };

export default function ReviewsAdmin() {
  return (
    <CrudList<ReviewItem>
      endpoint="/api/admin/reviews"
      listKey="reviews"
      title="Customer Reviews"
      subtitle='Reviews shown in "Loved By Our Customers" on the home page. Edit, delete or add new ones.'
      singular="review"
      emptyText="No reviews yet."
      reorderable
      fields={[
        { key: "title", label: "Headline", type: "text", required: true, placeholder: "e.g. Taste That Feels Like Home" },
        { key: "text", label: "Review", type: "textarea", required: true },
        { key: "name", label: "Customer name", type: "text", required: true, placeholder: "e.g. Priya S." },
        { key: "product", label: "Product bought", type: "text", required: true, placeholder: "e.g. A2 Bilona Ghee" },
      ]}
      blank={() => ({ title: "", text: "", name: "", product: "" })}
      describe={(r) => ({ title: r.title, subtitle: `${r.name} · ${r.product} — ${r.text}`, emoji: "💬" })}
      toBody={(d) => ({
        title: String(d.title ?? ""),
        text: String(d.text ?? ""),
        name: String(d.name ?? ""),
        product: String(d.product ?? ""),
      })}
    />
  );
}