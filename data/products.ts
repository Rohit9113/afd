// FILE PATH: data/products.ts
// Sirf types. Products, product types aur reviews ab server (API) se aate hain.

/* ---------- Types ---------- */
export type Product = {
  id: string;
  name: string;
  badge?: string;
  rating: number;
  size: string;
  price: number;
  oldPrice?: number;
  image?: string; // product photo (server ka image URL), optional
  emoji: string; // image na ho ya load na ho to ye dikhega
  color: string; // card ka background
  stock?: number; // kitne bache hain (admin se badalta hai)
  category?: string; // product type ki id (admin se)
  active?: boolean; // false = website par nahi dikhega
  inStock?: boolean; // server se: false = sold out (exact stock nahi bheja jaata)
  lowStock?: boolean; // server se: true = "Only a few left"
};

export type Category = {
  name: string;
  href: string; // click par kahan jaye
  image?: string;
  emoji: string; // image na mile to ye dikhega
};

export type Testimonial = {
  title: string;
  text: string;
  name: string;
  product: string;
};