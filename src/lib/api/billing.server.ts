/** Plans, free weeks and changes in Stripe. Stripe is the truth, the browser only shows it. */
import type Stripe from "stripe";
import { TRIAL_DAYS } from "@/lib/dp-access";
import { PLANS } from "@/lib/plans";

type Member = { id: string; email: string };

/** Statuses that mean the member has a plan, best first. */
const LIVE = ["active", "trialing", "past_due", "unpaid", "paused"];

async function recordsOf(stripe: Stripe, member: Member) {
  const found = await stripe.customers.list({ email: member.email, limit: 100 });
  const isTheirs = (metadata: Stripe.Metadata | null) =>
    !metadata?.["userId"] || metadata["userId"] === member.id;
  const customers = found.data.filter((c) => isTheirs(c.metadata));
  const lists = await Promise.all(
    customers.map((c) => stripe.subscriptions.list({ customer: c.id, status: "all", limit: 100 })),
  );
  const all = lists.flatMap((list) => list.data).filter((s) => isTheirs(s.metadata));
  return { customers, all };
}

/** Everything Stripe knows about this member. */
export async function findMember(stripe: Stripe, member: Member) {
  const { customers, all } = await recordsOf(stripe, member);
  const live = LIVE.flatMap((status) => all.filter((s) => s.status === status))[0] ?? null;
  const customerId = live
    ? typeof live.customer === "string"
      ? live.customer
      : live.customer.id
    : (customers[0]?.id ?? null);
  // A checkout that was never finished does not use up the free week.
  const hadPlan = all.some((s) => !s.status.startsWith("incomplete"));
  return { customerId, live, canTry: !hadPlan };
}

export function describe(subscription: Stripe.Subscription) {
  const item = subscription.items.data[0];
  const end = item?.current_period_end;
  return {
    status:
      subscription.status === "active"
        ? ("active" as const)
        : subscription.status === "trialing"
          ? ("trialing" as const)
          : ("problem" as const),
    amount: item?.price.unit_amount ? item.price.unit_amount / 100 : 0,
    periodEnd: end ? new Date(end * 1000).toISOString() : null,
    ending: subscription.cancel_at_period_end || subscription.cancel_at !== null,
  };
}

/** The Stripe price for a plan. Made the first time it is needed, in test and live mode alike. */
async function priceFor(stripe: Stripe, amount: number): Promise<string> {
  const plan = PLANS.find((p) => p.amount === amount);
  if (!plan) throw new Error("Unknown plan");
  const key = `dp_monthly_${amount}`;
  const existing = await stripe.prices.list({ lookup_keys: [key], active: true, limit: 1 });
  if (existing.data[0]) return existing.data[0].id;
  const created = await stripe.prices.create(
    {
      currency: "usd",
      unit_amount: amount * 100,
      recurring: { interval: "month" },
      lookup_key: key,
      product_data: { name: `DP ${plan.name}` },
    },
    // Two people at once still make one price.
    { idempotencyKey: key },
  );
  return created.id;
}

/** Opens Stripe's own card page. A first plan starts with a free week. */
export async function startCheckout(
  stripe: Stripe,
  member: Member,
  amount: number,
  origin: string,
): Promise<string> {
  const { customerId, live, canTry } = await findMember(stripe, member);
  if (live) throw new Error("You already have a plan. Refresh the page to see it.");

  const customer =
    customerId ??
    (
      await stripe.customers.create(
        { email: member.email, metadata: { userId: member.id } },
        { idempotencyKey: `customer_${member.id}` },
      )
    ).id;

  // An older card page left open in another tab could start a second plan.
  const open = await stripe.checkout.sessions.list({ customer, status: "open", limit: 100 });
  await Promise.all(open.data.map((s) => stripe.checkout.sessions.expire(s.id)));

  const session = await stripe.checkout.sessions.create({
    customer,
    client_reference_id: member.id,
    mode: "subscription",
    line_items: [{ price: await priceFor(stripe, amount), quantity: 1 }],
    payment_method_collection: "always",
    subscription_data: {
      metadata: { userId: member.id },
      ...(canTry
        ? {
            trial_period_days: TRIAL_DAYS,
            trial_settings: { end_behavior: { missing_payment_method: "cancel" as const } },
          }
        : {}),
    },
    allow_promotion_codes: true,
    success_url: `${origin}/subscribe?checkout=success`,
    cancel_url: `${origin}/subscribe`,
  });
  if (!session.url) throw new Error("The card page could not be opened");
  return session.url;
}

/**
 * Moves a member to another plan. In the free week nothing is charged. After
 * it, a bigger plan charges the difference for the rest of the month now, and a
 * smaller one takes it off the next bill.
 */
export async function changePlan(stripe: Stripe, member: Member, amount: number): Promise<void> {
  const { live } = await findMember(stripe, member);
  const item = live?.items.data[0];
  if (!live || !item) throw new Error("You have no plan to change yet.");
  const now = describe(live);
  if (now.status === "problem") throw new Error("Fix your card first, then change your plan.");
  if (now.ending) throw new Error("Your plan is set to end. Keep it in Settings first.");
  if (now.amount === amount) return;

  const price = await priceFor(stripe, amount);
  const bigger = amount > now.amount;
  await stripe.subscriptions.update(live.id, {
    items: [{ id: item.id, price }],
    ...(now.status === "trialing"
      ? { proration_behavior: "none" as const }
      : bigger
        ? {
            proration_behavior: "always_invoice" as const,
            // No money, no change.
            payment_behavior: "error_if_incomplete" as const,
          }
        : { proration_behavior: "create_prorations" as const }),
  });
}

/**
 * For an account that is being deleted: ends every plan right away, so the card
 * is never charged again. Throws when Stripe does not confirm all of it.
 *
 * The user id is taken off the Stripe records. If the same email joins again,
 * they are found by email, and there is no second free week.
 */
export async function endAllPlans(stripe: Stripe, member: Member): Promise<void> {
  const { customers, all } = await recordsOf(stripe, member);
  const metadata = { userId: "" };
  for (const customer of customers) {
    // A card page left open could start a new plan.
    const open = await stripe.checkout.sessions.list({
      customer: customer.id,
      status: "open",
      limit: 100,
    });
    await Promise.all(open.data.map((s) => stripe.checkout.sessions.expire(s.id)));
  }
  for (const plan of all) {
    // A checkout that was never finished: nothing to end or remember.
    if (plan.status === "incomplete_expired") continue;
    if (plan.status !== "canceled") await stripe.subscriptions.cancel(plan.id);
    await stripe.subscriptions.update(plan.id, { metadata });
  }
  for (const customer of customers) await stripe.customers.update(customer.id, { metadata });
}

/**
 * Stops the plan at the end of the time that is paid for. Null when there is no
 * working plan to wait for. `stopped` is false when they had cancelled already.
 */
export async function endPlanLater(
  stripe: Stripe,
  member: Member,
): Promise<{ until: string; stopped: boolean } | null> {
  const { live } = await findMember(stripe, member);
  if (!live) return null;
  const { status, periodEnd, ending } = describe(live);
  if (status === "problem" || !periodEnd) return null;
  if (!ending) await stripe.subscriptions.update(live.id, { cancel_at_period_end: true });
  return { until: periodEnd, stopped: !ending };
}

/** Takes back endPlanLater, if the plan is still running. */
export async function keepPlan(stripe: Stripe, member: Member): Promise<void> {
  const { live } = await findMember(stripe, member);
  if (live?.cancel_at_period_end)
    await stripe.subscriptions.update(live.id, { cancel_at_period_end: false });
}
