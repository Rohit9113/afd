/**
 * FILE PATH: lib/orderStatus.ts
 *
 * Order statuses, shared by the model and the APIs (no database code here).
 */
export const FLOW = ["placed", "packed", "shipped", "out_for_delivery", "delivered"] as const;
export const ORDER_STATUSES = [...FLOW, "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** An order can only be cancelled before it is shipped */
export const CANCELLABLE: OrderStatus[] = ["placed", "packed"];

/** Only finished orders (delivered or cancelled) may be deleted */
export const DELETABLE: OrderStatus[] = ["delivered", "cancelled"];

export const PAYMENT_METHODS = ["cod", "upi", "card", "netbanking"] as const;
export const PAYMENT_LABELS: Record<(typeof PAYMENT_METHODS)[number], string> = {
  cod: "Cash on Delivery",
  upi: "UPI",
  card: "Card",
  netbanking: "Net Banking",
};


/** Payment methods customers can use TODAY. Online methods are switched on when a payment gateway is added. */
export const ENABLED_PAYMENT_METHODS: readonly string[] = ["cod"];