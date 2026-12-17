/**
 * FILE PATH: lib/userOrders.ts
 *
 * What a CUSTOMER sees of an order (their own order only). Same data as the admin sees, without
 * the internal customer id.
 */
import { CANCELLABLE, PAYMENT_LABELS, type OrderStatus } from "./orderStatus";

type RawOrder = {
  _id: unknown;
  orderNumber: string;
  customer?: { name?: string | null; phone?: string | null } | null;
  address?: { line1?: string | null; line2?: string | null; city?: string | null; state?: string | null; pincode?: string | null } | null;
  items: { product?: unknown; name: string; size?: string | null; price: number; qty: number; emoji?: string | null; color?: string | null; image?: string | null }[];
  subtotal: number;
  shipping: number;
  total: number;
  payment?: { method: keyof typeof PAYMENT_LABELS; paid?: boolean | null; detail?: string | null } | null;
  status: OrderStatus;
  statusHistory?: { status: OrderStatus; at: Date }[];
  deliveredAt?: Date | null;
  cancelledAt?: Date | null;
  cancelReason?: string | null;
  createdAt?: Date;
};

export function serializeUserOrder(o: RawOrder) {
  const method = o.payment?.method ?? "cod";
  return {
    id: String(o._id),
    orderNumber: o.orderNumber,
    status: o.status,
    canCancel: CANCELLABLE.includes(o.status), // the "Cancel order" button
    items: o.items.map((i) => ({
      productId: i.product ? String(i.product) : null,
      name: i.name,
      size: i.size ?? "",
      price: i.price,
      qty: i.qty,
      lineTotal: Math.round(i.price * i.qty * 100) / 100,
      emoji: i.emoji ?? "",
      color: i.color ?? "",
      image: i.image ?? "",
    })),
    itemCount: o.items.reduce((n, i) => n + i.qty, 0),
    subtotal: o.subtotal,
    shipping: o.shipping,
    total: o.total,
    payment: { method, label: PAYMENT_LABELS[method] ?? method, paid: !!o.payment?.paid, detail: o.payment?.detail ?? "" },
    address: {
      fullName: o.customer?.name ?? "",
      phone: o.customer?.phone ?? "",
      line1: o.address?.line1 ?? "",
      line2: o.address?.line2 ?? "",
      city: o.address?.city ?? "",
      state: o.address?.state ?? "",
      pincode: o.address?.pincode ?? "",
    },
    statusHistory: (o.statusHistory ?? []).map((h) => ({ status: h.status, at: h.at })),
    deliveredAt: o.deliveredAt ?? null,
    cancelledAt: o.cancelledAt ?? null,
    cancelReason: o.cancelReason ?? "",
    createdAt: o.createdAt ?? null,
  };
}