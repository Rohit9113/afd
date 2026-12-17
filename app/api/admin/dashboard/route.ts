/**
 * FILE PATH: app/api/admin/dashboard/route.ts
 * URL:       GET /api/admin/dashboard
 * Auth:      header "Authorization: Bearer <admin token>" (required)
 *
 * The numbers shown on the admin Dashboard page.
 */
import { connection } from "next/server";
import { connectDB } from "@/lib/db";
import { LOW_STOCK_LIMIT } from "@/lib/constants";
import { fail, ok, serverError } from "@/lib/http";
import { getCurrentAdmin } from "@/lib/session";
import Announcement from "@/models/Announcement";
import Category from "@/models/Category";
import ExperienceCard from "@/models/ExperienceCard";
import Product from "@/models/Product";
import Review from "@/models/Review";
import Subscriber from "@/models/Subscriber";

const SHOW_AT_MOST = 50; // the "Needs attention" list shows this many products (the total is also returned)

export async function GET() {
  await connection(); // always run per request, never at build time (Next.js 16 Cache Components)
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return fail("No admin is logged in. Please log in.", 401, { loggedIn: false });

    await connectDB();
    const lowStock = { stock: { $lte: LOW_STOCK_LIMIT } };

    const [
      products,
      hiddenProducts,
      categories,
      experience,
      reviews,
      announcements,
      activeAnnouncements,
      subscribers,
      lowStockTotal,
      lowStockItems,
    ] = await Promise.all([
      Product.countDocuments(),
      Product.countDocuments({ active: false }),
      Category.countDocuments(),
      ExperienceCard.countDocuments(),
      Review.countDocuments(),
      Announcement.countDocuments(),
      Announcement.countDocuments({ active: true }),
      Subscriber.countDocuments(),
      Product.countDocuments(lowStock),
      Product.find(lowStock).sort({ stock: 1, name: 1 }).limit(SHOW_AT_MOST).select("name stock").lean(),
    ]);

    return ok({
      stats: {
        products: { total: products, visible: products - hiddenProducts, hidden: hiddenProducts },
        categories,
        experience,
        reviews,
        announcements: { total: announcements, active: activeAnnouncements },
        subscribers,
      },
      lowStockLimit: LOW_STOCK_LIMIT,
      needsAttention: {
        total: lowStockTotal,
        items: lowStockItems.map((p) => ({
          id: String(p._id),
          name: p.name,
          stock: p.stock,
          status: p.stock <= 0 ? "out_of_stock" : "low_stock",
        })),
      },
    });
  } catch (err) {
    return serverError(err);
  }
}