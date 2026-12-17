"use client";

/**
 * FILE PATH: components/admin/CategoriesAdmin.tsx
 * Page: /admin/categories  (Product Types: Ghee, Oil, Atta...)
 * Website par ye "Products" wali gol icons ki row me dikhte hain.
 *
 * Real API: /api/admin/categories
 */
import CrudList from "./CrudList";

type CategoryItem = {
  id: string;
  name: string;
  slug: string;
  emoji: string;
  image: string;
  href: string;
  productCount: number;
};

export default function CategoriesAdmin() {
  return (
    <CrudList<CategoryItem>
      endpoint="/api/admin/categories"
      listKey="categories"
      title="Product Types"
      subtitle="Categories like Ghee, Oil, Atta. These show as round icons on the home page."
      singular="product type"
      emptyText="No product types yet. Add your first one."
      fields={[
        { key: "name", label: "Name", type: "text", required: true, placeholder: "e.g. Pure Cow Ghee" },
        { key: "emoji", label: "Emoji (shown if no photo)", type: "text", required: true, placeholder: "🫙" },
        { key: "image", label: "Icon photo", type: "image", hint: "Optional. A square photo works best (PNG, JPG, WEBP or GIF up to 2 MB)." },
        { key: "href", label: "Link", type: "text", placeholder: "/collections/ghee", hint: "Leave empty to create automatically from the name" },
      ]}
      blank={() => ({ name: "", emoji: "", image: "", href: "" })}
      describe={(c) => ({
        title: c.name,
        subtitle: `${c.href} · ${c.productCount} product${c.productCount === 1 ? "" : "s"}`,
        emoji: c.emoji,
        image: c.image || undefined,
      })}
      toBody={(d, existing) => {
        // Link ko haath se nahi badla aur wo purane naam se bana tha: naam badle to naya link khud ban jaye
        const untouchedAuto = !!existing && d.href === existing.href && existing.href === `/collections/${existing.slug}`;
        return {
          name: String(d.name ?? ""),
          emoji: String(d.emoji ?? ""),
          image: String(d.image ?? ""), // "" = photo hata do
          href: untouchedAuto ? "" : String(d.href ?? ""), // "" = naam se khud banao
        };
      }}
      deleteNote={(c) =>
        c.productCount ? `${c.productCount} product(s) use this type and will become "Uncategorised".` : undefined
      }
    />
  );
}