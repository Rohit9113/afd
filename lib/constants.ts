/**
 * FILE PATH: lib/constants.ts
 *
 * Fixed values shared by the API. Later the admin can change some of these from
 * Admin -> Settings, and they will move to the database.
 */

// A product with this many items or fewer is shown under "Needs attention"
export const LOW_STOCK_LIMIT = 5;
export const MAX_CART_QTY = 10;

// Card background colours a product can use (same list as the admin panel's colour picker)
export const COLOR_VALUES = [
  "bg-amber-100",
  "bg-amber-50",
  "bg-orange-100",
  "bg-yellow-100",
  "bg-lime-100",
  "bg-green-100",
  "bg-emerald-100",
  "bg-sky-100",
  "bg-rose-100",
  "bg-red-100",
  "bg-stone-200",
] as const;



/** A customer can keep at most this many products in the wishlist. */
export const MAX_WISHLIST = 100;