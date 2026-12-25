/**
 * DP Membership price IDs (pay-what-you-want monthly contribution).
 * The defaults belong to the owner's live Stripe account. Stripe test mode has
 * its own prices, so a test setup overrides them with VITE_STRIPE_PRICE_*.
 * Client-safe: these are publishable identifiers, not secrets.
 */
export const STRIPE_PRICE_IDS: Record<number, string> = {
  15: import.meta.env["VITE_STRIPE_PRICE_15"] || "price_1ULwFXH9hQq6CpRG7na79lmc",
  30: import.meta.env["VITE_STRIPE_PRICE_30"] || "price_1ULwFCH9hQq6CpRGtjsE6rLa",
  45: import.meta.env["VITE_STRIPE_PRICE_45"] || "price_1ULwFlH9hQq6CpRGlytckGTX",
  75: import.meta.env["VITE_STRIPE_PRICE_75"] || "price_1ULwGaH9hQq6CpRGkUSz0mEH",
};

export const STRIPE_PRODUCT_ID = "prod_VMfa7ZeIGb4XcT";

export function priceIdForAmount(amount: number): string | null {
  return STRIPE_PRICE_IDS[amount] ?? null;
}

export function amountForPriceId(priceId: string): number | null {
  const entry = Object.entries(STRIPE_PRICE_IDS).find(([, id]) => id === priceId);
  return entry ? Number(entry[0]) : null;
}
