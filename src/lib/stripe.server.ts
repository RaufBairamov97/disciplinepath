import Stripe from "stripe";

/**
 * Server-only Stripe client. The secret key is injected by the Stripe
 * integration as STRIPE_SECRET_KEY and is never available in the browser.
 */
export function getStripe(): Stripe {
  const key = process.env["STRIPE_SECRET_KEY"];
  if (!key) throw new Error("STRIPE_SECRET_KEY is not configured");
  if (process.env["APP_ENV"] === "local" && /^(sk|rk)_live_/.test(key)) {
    throw new Error("Refusing to use a live Stripe key locally. Use a test mode key.");
  }
  return new Stripe(key);
}
