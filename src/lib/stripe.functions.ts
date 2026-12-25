import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { recordStripePlan } from "@/lib/api/member-plans.server";
import { getStripe } from "@/lib/stripe.server";

function originFromRequest(): string {
  const origin = getRequestHeader("origin");
  return origin || "https://dspn.lovable.app";
}

async function userEmail(context: {
  supabase: {
    auth: { getUser: () => Promise<{ data: { user: { email?: string | null } | null } }> };
  };
  claims: { email?: string };
}): Promise<string> {
  const fromClaims = context.claims?.email;
  if (fromClaims) return fromClaims;
  const { data } = await context.supabase.auth.getUser();
  if (!data?.user?.email) throw new Error("Your account has no email to charge");
  return data.user.email;
}

/** Creates a Stripe Checkout session for the chosen monthly contribution. */
export const createStripeCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ priceId: z.string().startsWith("price_") }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const stripe = getStripe();
    const email = await userEmail(context);

    const customers = await stripe.customers.list({ email, limit: 1 });
    const customerId = customers.data[0]?.id;

    const session = await stripe.checkout.sessions.create({
      ...(customerId ? { customer: customerId } : { customer_email: email }),
      line_items: [{ price: data.priceId, quantity: 1 }],
      mode: "subscription",
      client_reference_id: context.userId,
      subscription_data: { metadata: { userId: context.userId } },
      allow_promotion_codes: true,
      success_url: `${originFromRequest()}/subscribe?checkout=success`,
      cancel_url: `${originFromRequest()}/subscribe`,
    });

    if (!session.url) throw new Error("Checkout session could not be created");
    return { url: session.url };
  });

/** Server-side truth about the signed-in user's subscription. */
export const checkStripeSubscription = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const stripe = getStripe();
    const email = await userEmail(context);

    const customers = await stripe.customers.list({ email, limit: 1 });
    const customer = customers.data[0];
    if (!customer) {
      await recordStripePlan(context.userId, null);
      return { subscribed: false, amount: null, currentPeriodEnd: null, cancelAtPeriodEnd: false };
    }

    const subs = await stripe.subscriptions.list({
      customer: customer.id,
      status: "active",
      limit: 1,
    });
    const sub = subs.data[0];
    if (!sub) {
      await recordStripePlan(context.userId, null);
      return { subscribed: false, amount: null, currentPeriodEnd: null, cancelAtPeriodEnd: false };
    }

    const item = sub.items.data[0];
    const rawEnd =
      item?.current_period_end ??
      (sub as unknown as { current_period_end?: number }).current_period_end ??
      null;
    const amount = item?.price?.unit_amount ? item.price.unit_amount / 100 : null;
    const currentPeriodEnd = rawEnd ? new Date(rawEnd * 1000).toISOString() : null;
    await recordStripePlan(context.userId, { amount: amount ?? 0, currentPeriodEnd });

    return {
      subscribed: true,
      amount,
      currentPeriodEnd,
      cancelAtPeriodEnd: sub.cancel_at_period_end,
    };
  });

/** Opens the Stripe Customer Portal so members can manage or cancel their plan. */
export const createStripePortal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const stripe = getStripe();
    const email = await userEmail(context);

    const customers = await stripe.customers.list({ email, limit: 1 });
    const customer = customers.data[0];
    if (!customer) throw new Error("No billing profile yet — subscribe first");

    const session = await stripe.billingPortal.sessions.create({
      customer: customer.id,
      return_url: `${originFromRequest()}/subscribe`,
    });
    return { url: session.url };
  });
