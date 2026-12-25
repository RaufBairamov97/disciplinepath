import Stripe from "stripe";

/**
 * Server-only Stripe client. The secret key is injected by the Stripe
 * integration as STRIPE_SECRET_KEY and is never available in the browser.
 */
export function getStripe(): Stripe {
  const key = process.env["STRIPE_SECRET_KEY"];
  if (!key) throw new Error("STRIPE_SECRET_KEY is not configured");
  return new Stripe(key);
}
