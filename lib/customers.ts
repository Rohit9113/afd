/**
 * FILE PATH: lib/customers.ts
 *
 * Shared by the admin customer APIs: order totals per customer, and the JSON shape of a customer.
 * The password hash and tokenVersion are never part of it.
 */
import mongoose from "mongoose";
import Order from "@/models/Order";

export type CustomerStats = { orderCount: number; totalSpent: number; lastOrderAt: Date | null };
const EMPTY: CustomerStats = { orderCount: 0, totalSpent: 0, lastOrderAt: null };

/**
 * orderCount = all orders of the customer. totalSpent = money of orders that are NOT cancelled.
 * One query for all the given customers.
 */
export async function statsFor(ids: unknown[]): Promise<Map<string, CustomerStats>> {
  const map = new Map<string, CustomerStats>();
  if (!ids.length) return map;
  const rows = await Order.aggregate<{ _id: unknown; orderCount: number; totalSpent: number; lastOrderAt: Date }>([
    { $match: { user: { $in: ids.map((i) => new mongoose.Types.ObjectId(String(i))) } } },
    {
      $group: {
        _id: "$user",
        orderCount: { $sum: 1 },
        totalSpent: { $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 0, "$total"] } },
        lastOrderAt: { $max: "$createdAt" },
      },
    },
  ]);
  for (const r of rows) {
    map.set(String(r._id), { orderCount: r.orderCount, totalSpent: Math.round(r.totalSpent * 100) / 100, lastOrderAt: r.lastOrderAt });
  }
  return map;
}

export const statsOrEmpty = (map: Map<string, CustomerStats>, id: unknown) => map.get(String(id)) ?? EMPTY;

type RawCustomer = {
  _id: unknown;
  name: string;
  email: string;
  phone: string;
  blocked?: boolean | null;
  lastLoginAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
};

export function serializeCustomer(u: RawCustomer, stats: CustomerStats) {
  return {
    id: String(u._id),
    name: u.name,
    email: u.email,
    phone: u.phone,
    blocked: !!u.blocked,
    orderCount: stats.orderCount,
    totalSpent: stats.totalSpent,
    lastOrderAt: stats.lastOrderAt,
    lastLoginAt: u.lastLoginAt ?? null,
    createdAt: u.createdAt ?? null,
    updatedAt: u.updatedAt ?? null,
  };
}