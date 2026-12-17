"use client";

/**
 * FILE PATH: components/admin/ProductsAdmin.tsx
 * Page: /admin/products
 *
 * Real API: /api/admin/products (list, create, edit, delete, quick price/stock, visibility)
 *           /api/admin/categories (product type list)
 *           /api/admin/images (photo upload, inside ImageField)
 */
import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { HiOutlinePencilSquare, HiOutlinePlus, HiOutlineTrash } from "react-icons/hi2";
import { adminApi } from "@/data/admin";
import { assetUrl } from "@/lib/api";
import {
  COLOR_OPTIONS,
  ColorPicker,
  ConfirmDialog,
  EmptyState,
  ImageField,
  Modal,
  PageHeader,
  Pager,
  SelectField,
  TextField,
  Toggle,
  ToggleField,
  btnGhost,
  btnPrimary,
  iconBtn,
  isValidImage,
} from "./ui";

const LIMIT = 20;
const LOW_STOCK_LIMIT = 5; // server ke lib/constants.ts jaisa: itne ya kam bache = "low stock"

const money = (n: number) => `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

/* ---------- Server product (lib/products.ts serializeProduct) ---------- */
type ApiProduct = {
  id: string;
  name: string;
  size: string;
  price: number;
  oldPrice: number | null;
  stock: number;
  category: string | null;
  categoryName: string | null;
  badge: string;
  rating: number;
  emoji: string;
  color: string;
  image: string;
  active: boolean;
};

type CategoryOpt = { id: string; name: string };

/* ---------- Filters ---------- */
type Filters = { q: string; category: string; stock: "" | "in" | "low" | "out"; sort: string; page: number };
const START: Filters = { q: "", category: "all", stock: "", sort: "newest", page: 1 };

const SORTS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "name", label: "Name A-Z" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "stock_asc", label: "Stock: low to high" },
  { value: "stock_desc", label: "Stock: high to low" },
];

function buildQuery(f: Filters): string {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.category !== "all") p.set("category", f.category); // category id, ya "none" = Uncategorised
  if (f.stock) p.set("stock", f.stock);
  p.set("sort", f.sort);
  p.set("page", String(f.page));
  p.set("limit", String(LIMIT));
  return p.toString();
}

// "pagination" ke exact naam mujhe nahi pata the, isliye jo mile wahi padhta hai
function pageInfo(raw: unknown, count: number, page: number) {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  const total = n(r.total) ?? n(r.totalItems) ?? n(r.totalProducts) ?? n(r.count);
  const pages = n(r.totalPages) ?? n(r.pages);
  const hasNext =
    typeof r.hasNext === "boolean" ? r.hasNext : pages !== null ? page < pages : total !== null ? page * LIMIT < total : count === LIMIT;
  return { total, hasNext };
}

type Result = { key: string; products: ApiProduct[]; total: number | null; hasNext: boolean; error: string };

/* ---------- Form ke liye sab kuch text me ---------- */
type Draft = {
  name: string;
  size: string;
  price: string;
  oldPrice: string;
  stock: string;
  category: string;
  badge: string;
  rating: string;
  emoji: string;
  color: string;
  image: string;
  active: boolean;
};
type Errors = Partial<Record<keyof Draft, string>>;

const BLANK: Draft = {
  name: "",
  size: "",
  price: "",
  oldPrice: "",
  stock: "20",
  category: "",
  badge: "",
  rating: "4.5",
  emoji: "🫙",
  color: COLOR_OPTIONS[0].value,
  image: "",
  active: true,
};

const toDraft = (p: ApiProduct): Draft => ({
  name: p.name,
  size: p.size,
  price: String(p.price),
  oldPrice: p.oldPrice !== null ? String(p.oldPrice) : "",
  stock: String(p.stock),
  category: p.category ?? "",
  badge: p.badge ?? "",
  rating: String(p.rating),
  emoji: p.emoji,
  color: p.color,
  image: p.image ?? "",
  active: p.active,
});

function validate(d: Draft): Errors {
  const e: Errors = {};
  if (d.name.trim().length < 2) e.name = "Enter the product name";
  if (!d.size.trim()) e.size = "Enter the size, e.g. 500g";
  const price = Number(d.price);
  if (!d.price.trim() || Number.isNaN(price) || price <= 0) e.price = "Enter a price above 0";
  if (d.oldPrice.trim()) {
    const old = Number(d.oldPrice);
    if (Number.isNaN(old) || old <= price) e.oldPrice = "Old price must be higher than the price";
  }
  const stock = Number(d.stock);
  if (!d.stock.trim() || !Number.isInteger(stock) || stock < 0) e.stock = "Enter a whole number (0 or more)";
  const rating = Number(d.rating);
  if (!d.rating.trim() || Number.isNaN(rating) || rating < 0 || rating > 5) e.rating = "Rating must be 0 to 5";
  if (!d.emoji.trim()) e.emoji = "Enter an emoji";
  if (d.image && !isValidImage(d.image)) e.image = "Upload a photo, or use a path starting with /";
  return e;
}

/* ---------- List me seedha number badalna (price / stock) ---------- */
function InlineNumber({
  label,
  value,
  prefix,
  integer,
  onCommit,
}: {
  label: string;
  value: number;
  prefix?: string;
  integer?: boolean;
  onCommit: (n: number) => Promise<boolean>; // false = server ne mana kiya
}) {
  const commit = async (el: HTMLInputElement) => {
    const n = Number(el.value);
    const valid = el.value.trim() !== "" && !Number.isNaN(n) && n >= (integer ? 0 : 0.01) && (!integer || Number.isInteger(n));
    if (!valid) {
      el.value = String(value); // galat hai to wapas purani value
      return;
    }
    if (n === value) return;
    const saved = await onCommit(n);
    if (!saved) el.value = String(value); // server ne mana kiya: purani value wapas
  };

  return (
    <label className="block text-[10px] font-semibold uppercase tracking-wide text-green-900/60">
      {label}
      <span className="mt-0.5 flex items-center rounded-lg border border-green-200 bg-white px-2 focus-within:border-green-700 focus-within:ring-4 focus-within:ring-green-700/10">
        {prefix && <span className="text-sm font-semibold text-green-900/70">{prefix}</span>}
        {/* key=value: value badle to input naya ban jata hai */}
        <input
          key={value}
          defaultValue={value}
          inputMode={integer ? "numeric" : "decimal"}
          aria-label={label}
          onBlur={(e) => void commit(e.currentTarget)}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          className="w-20 bg-transparent py-1.5 text-sm font-bold normal-case tracking-normal text-green-950 outline-none"
        />
      </span>
    </label>
  );
}

/* ---------- Main ---------- */
export default function ProductsAdmin() {
  const [filters, setFilters] = useState<Filters>(START);
  const [qInput, setQInput] = useState(""); // search box (thoda ruk kar server ko jata hai)
  const [tick, setTick] = useState(0); // list dobara mangwane ke liye
  const [result, setResult] = useState<Result | null>(null);
  const [categories, setCategories] = useState<CategoryOpt[]>([]);

  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [draft, setDraft] = useState<Draft>(BLANK);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState<ApiProduct | null>(null);
  const [saveError, setSaveError] = useState("");

  const qs = useMemo(() => buildQuery(filters), [filters]);
  const key = `${qs}|${tick}`;
  const loading = result?.key !== key;

  /* ----- list (server se) ----- */
  useEffect(() => {
    let cancelled = false;
    const page = filters.page;
    void adminApi<{ products: ApiProduct[]; pagination?: unknown }>(`/api/admin/products?${qs}`).then((res) => {
      if (cancelled) return;
      if (res.ok) {
        const list = Array.isArray(res.data.products) ? res.data.products : [];
        setResult({ key, products: list, ...pageInfo(res.data.pagination, list.length, page), error: "" });
      } else {
        setResult((prev) => ({ key, products: prev?.products ?? [], total: prev?.total ?? null, hasNext: false, error: res.error }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [key, qs, filters.page]);

  /* ----- product types (select ke liye) ----- */
  useEffect(() => {
    let cancelled = false;
    void adminApi<{ categories: CategoryOpt[] }>("/api/admin/categories").then((res) => {
      if (!cancelled && res.ok) setCategories((res.data.categories ?? []).map((c) => ({ id: c.id, name: c.name })));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  /* ----- search: 350ms ruk kar ----- */
  useEffect(() => {
    const t = setTimeout(() => {
      const q = qInput.trim();
      setFilters((f) => (f.q === q ? f : { ...f, q, page: 1 }));
    }, 350);
    return () => clearTimeout(t);
  }, [qInput]);

  const items = result?.products ?? [];
  const hasFilters = filters.q !== "" || filters.category !== "all" || filters.stock !== "";

  const catOptions = [{ value: "", label: "Uncategorised" }, ...categories.map((c) => ({ value: c.id, label: c.name }))];
  const setFilter = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch, page: 1 }));
  const reload = () => setTick((t) => t + 1);

  const updateLocal = (id: string, changes: Partial<ApiProduct>) =>
    setResult((prev) => (prev ? { ...prev, products: prev.products.map((p) => (p.id === id ? { ...p, ...changes } : p)) } : prev));

  /* ----- price / stock seedha list se (PATCH /:id) ----- */
  const quick = async (p: ApiProduct, body: { price?: number; stock?: number }): Promise<boolean> => {
    setSaveError("");
    const res = await adminApi(`/api/admin/products/${p.id}`, { method: "PATCH", body });
    if (!res.ok) {
      setSaveError(res.error);
      return false;
    }
    updateLocal(p.id, body);
    return true;
  };

  /* ----- website par dikhao / chhupao (PATCH /:id/visibility) ----- */
  const setVisible = async (p: ApiProduct, active: boolean) => {
    setSaveError("");
    updateLocal(p.id, { active }); // turant dikhao
    const res = await adminApi(`/api/admin/products/${p.id}/visibility`, { method: "PATCH", body: { active } });
    if (!res.ok) {
      updateLocal(p.id, { active: !active }); // server ne mana kiya: wapas
      setSaveError(res.error);
    }
  };

  /* ----- add / edit ----- */
  const openNew = () => {
    setDraft({ ...BLANK, category: categories[0]?.id ?? "" });
    setErrors({});
    setFormError("");
    setEditingId("new");
  };
  const openEdit = (p: ApiProduct) => {
    setDraft(toDraft(p));
    setErrors({});
    setFormError("");
    setEditingId(p.id);
  };
  const close = () => {
    if (saving) return;
    setEditingId(null);
  };
  const setField = <K extends keyof Draft>(k: K, value: Draft[K]) => {
    setDraft((d) => ({ ...d, [k]: value }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const handleSave = async () => {
    if (saving || uploading) return;
    const errs = validate(draft);
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }

    const body = {
      name: draft.name.trim(),
      size: draft.size.trim(),
      price: Number(draft.price),
      oldPrice: draft.oldPrice.trim() ? Number(draft.oldPrice) : null, // null = hata do
      stock: Number(draft.stock),
      category: draft.category || null, // null = Uncategorised
      badge: draft.badge.trim(), // "" = hata do
      rating: Number(draft.rating),
      emoji: draft.emoji.trim(),
      color: draft.color,
      image: draft.image, // "" = hata do
      active: draft.active,
    };

    setSaving(true);
    setFormError("");
    const isNew = editingId === "new";
    const res = await adminApi(isNew ? "/api/admin/products" : `/api/admin/products/${editingId}`, {
      method: isNew ? "POST" : "PUT",
      body,
    });
    setSaving(false);

    if (!res.ok) {
      if (res.data?.fields) setErrors(res.data.fields as Errors); // server ne jo field galat bataya
      setFormError(res.error);
      return;
    }

    setEditingId(null);
    setSaveError("");
    if (isNew) setFilters((f) => ({ ...f, sort: "newest", page: 1 })); // naya product sabse upar dikhe
    reload();
  };

  /* ----- delete ----- */
  const handleDelete = async () => {
    if (!deleting) return;
    const target = deleting;
    setDeleting(null);
    setSaveError("");
    const res = await adminApi(`/api/admin/products/${target.id}`, { method: "DELETE" });
    if (!res.ok) {
      setSaveError(res.error);
      return;
    }
    if (items.length === 1 && filters.page > 1) setFilters((f) => ({ ...f, page: f.page - 1 }));
    else reload();
  };

  return (
    <>
      <PageHeader
        title="Products"
        subtitle="Add, edit or remove products. Change a price or stock straight from the list."
        action={
          <button onClick={openNew} className={btnPrimary}>
            <HiOutlinePlus size={18} />
            Add product
          </button>
        }
      />

      {/* Search + filters */}
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_200px_170px_190px]">
        <input
          value={qInput}
          onChange={(e) => setQInput(e.target.value)}
          placeholder="Search products..."
          aria-label="Search products"
          className="w-full rounded-xl border border-green-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-green-700 focus:ring-4 focus:ring-green-700/10"
        />
        <select
          value={filters.category}
          onChange={(e) => setFilter({ category: e.target.value })}
          aria-label="Filter by product type"
          className="w-full rounded-xl border border-green-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-green-700 focus:ring-4 focus:ring-green-700/10"
        >
          <option value="all">All product types</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
          <option value="none">Uncategorised</option>
        </select>
        <select
          value={filters.stock}
          onChange={(e) => setFilter({ stock: e.target.value as Filters["stock"] })}
          aria-label="Filter by stock"
          className="w-full rounded-xl border border-green-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-green-700 focus:ring-4 focus:ring-green-700/10"
        >
          <option value="">Any stock</option>
          <option value="in">In stock</option>
          <option value="low">Low stock</option>
          <option value="out">Out of stock</option>
        </select>
        <select
          value={filters.sort}
          onChange={(e) => setFilter({ sort: e.target.value })}
          aria-label="Sort products"
          className="w-full rounded-xl border border-green-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-green-700 focus:ring-4 focus:ring-green-700/10"
        >
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      {result?.total != null && (
        <div className="mb-4 flex flex-wrap gap-2 text-xs font-semibold">
          <span className="rounded-full bg-green-100 px-3 py-1 text-green-900">
            {result.total} {hasFilters ? "matching " : ""}product{result.total === 1 ? "" : "s"}
          </span>
        </div>
      )}

      {saveError && (
        <p role="alert" className="mb-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {saveError}
        </p>
      )}

      {/* ---------- List ---------- */}
      {result === null ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading products">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl border border-green-100 bg-white" />
          ))}
        </div>
      ) : result.error && items.length === 0 ? (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="text-sm font-semibold text-red-700">{result.error}</p>
          <button onClick={reload} className={`${btnGhost} mt-4`}>
            Try again
          </button>
        </div>
      ) : items.length === 0 ? (
        <EmptyState text={hasFilters ? "No products match your search." : "No products yet. Add your first product."} />
      ) : (
        <>
          {result.error && (
            <p role="alert" className="mb-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              {result.error}{" "}
              <button onClick={reload} className="font-bold underline">
                Try again
              </button>
            </p>
          )}
          <ul className={`space-y-3 transition-opacity ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
            <AnimatePresence initial={false} mode="popLayout">
              {items.map((p) => {
                const hidden = !p.active;
                return (
                  <motion.li
                    key={p.id}
                    layout
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.25 }}
                    className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl border border-green-100 bg-white p-4 shadow-sm"
                  >
                    {/* Image + name */}
                    <div className="flex min-w-60 flex-1 items-center gap-3">
                      <span
                        className={`relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl text-3xl ${p.color} ${hidden ? "opacity-50" : ""}`}
                      >
                        {p.image ? (
                          <Image src={assetUrl(p.image) ?? p.image} alt="" fill unoptimized sizes="64px" className="object-contain p-1" />
                        ) : (
                          p.emoji
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className={`line-clamp-2 text-sm font-bold text-green-950 ${hidden ? "opacity-60" : ""}`}>{p.name}</p>
                        <p className="mt-0.5 text-xs text-green-900/70">
                          {p.size} · {p.categoryName ?? "Uncategorised"}
                        </p>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {hidden && <span className="rounded-full bg-gray-200 px-2 py-0.5 text-[10px] font-bold text-gray-700">HIDDEN</span>}
                          {p.stock <= 0 ? (
                            <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">OUT OF STOCK</span>
                          ) : p.stock <= LOW_STOCK_LIMIT ? (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">LOW STOCK</span>
                          ) : null}
                          {p.oldPrice && (
                            <span className="rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-bold text-green-800">
                              was {money(p.oldPrice)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Quick edit */}
                    <div className="flex items-end gap-3">
                      <InlineNumber label="Price" prefix="₹" value={p.price} onCommit={(n) => quick(p, { price: n })} />
                      <InlineNumber label="Stock" integer value={p.stock} onCommit={(n) => quick(p, { stock: n })} />
                    </div>

                    {/* Visible + actions */}
                    <div className="ml-auto flex items-center gap-1">
                      <span className="mr-1 flex items-center gap-2 text-xs font-semibold text-green-900/70">
                        Visible
                        <Toggle checked={!hidden} onChange={(v) => void setVisible(p, v)} label={`Show ${p.name} on website`} />
                      </span>
                      <button onClick={() => openEdit(p)} aria-label={`Edit ${p.name}`} className={iconBtn}>
                        <HiOutlinePencilSquare size={19} />
                      </button>
                      <button
                        onClick={() => setDeleting(p)}
                        aria-label={`Delete ${p.name}`}
                        className={`${iconBtn} hover:bg-red-50 hover:text-red-600`}
                      >
                        <HiOutlineTrash size={19} />
                      </button>
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>

          <Pager page={filters.page} hasNext={result.hasNext} busy={loading} onPage={(page) => setFilters((f) => ({ ...f, page }))} />
        </>
      )}

      {/* ---------- Add / Edit ---------- */}
      <Modal
        wide
        open={editingId !== null}
        title={editingId === "new" ? "Add product" : "Edit product"}
        onClose={close}
        footer={
          <>
            {formError && (
              <p role="alert" className="mr-auto text-xs font-medium text-red-600">
                {formError}
              </p>
            )}
            <button onClick={close} disabled={saving} className={btnGhost}>
              Cancel
            </button>
            <button onClick={() => void handleSave()} disabled={saving || uploading} className={btnPrimary}>
              {saving ? "Saving..." : uploading ? "Uploading photo..." : editingId === "new" ? "Add product" : "Save changes"}
            </button>
          </>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSave();
          }}
          className="space-y-4"
        >
          <TextField label="Product name" required value={draft.name} onChange={(v) => setField("name", v)} error={errors.name} placeholder="e.g. A2 Ghee - Hand Churned Gir Cow Bilona Ghee" />

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Size" required value={draft.size} onChange={(v) => setField("size", v)} error={errors.size} placeholder="e.g. 500g, 1 L" />
            <SelectField label="Product type" value={draft.category} onChange={(v) => setField("category", v)} options={catOptions} error={errors.category} hint="Add types in Product Types" />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <TextField label="Price (₹)" required inputMode="decimal" value={draft.price} onChange={(v) => setField("price", v)} error={errors.price} placeholder="699" />
            <TextField label="Old price (₹)" inputMode="decimal" value={draft.oldPrice} onChange={(v) => setField("oldPrice", v)} error={errors.oldPrice} placeholder="optional" hint="Shows a % OFF tag" />
            <TextField label="Stock" required inputMode="numeric" value={draft.stock} onChange={(v) => setField("stock", v)} error={errors.stock} placeholder="20" />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <TextField label="Badge" value={draft.badge} onChange={(v) => setField("badge", v)} error={errors.badge} placeholder="🔥 Best Seller" hint="Optional tag on the card" />
            <TextField label="Rating (0-5)" inputMode="decimal" value={draft.rating} onChange={(v) => setField("rating", v)} error={errors.rating} />
            <TextField label="Emoji" required value={draft.emoji} onChange={(v) => setField("emoji", v)} error={errors.emoji} hint="Used if no photo" />
          </div>

          <ImageField
            label="Product photo"
            value={draft.image}
            onChange={(v) => setField("image", v)}
            onBusyChange={setUploading}
            error={errors.image}
            hint="PNG, JPG, WEBP or GIF up to 2 MB. Transparent PNG looks best on the coloured card."
          />

          <ColorPicker label="Card background colour" value={draft.color} onChange={(v) => setField("color", v)} />

          <ToggleField label="Show on website" hint="Turn off to hide this product without deleting it" checked={draft.active} onChange={(v) => setField("active", v)} />

          <button type="submit" hidden />
        </form>
      </Modal>

      {/* ---------- Delete ---------- */}
      <ConfirmDialog
        open={deleting !== null}
        title="Delete product?"
        message={`"${deleting?.name ?? ""}" will be removed from the website. This cannot be undone. (To just hide it, use the Visible switch instead.)`}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}