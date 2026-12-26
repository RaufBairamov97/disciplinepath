import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { changePlan, describe, findMember, startCheckout } from "@/lib/api/billing.server";
import { logger, serializeError } from "@/lib/api/logger.server";
import { recordStripePlan } from "@/lib/api/member-plans.server";
import { siteUrl } from "@/lib/api/site-url.server";
import { PLAN_AMOUNTS } from "@/lib/plans";
import { getStripe } from "@/lib/stripe.server";

function originFromRequest(): string {
  return getRequestHeader("origin") || siteUrl();
}

async function memberFrom(context: {
  userId: string;
  supabase: {
    auth: { getUser: () => Promise<{ data: { user: { email?: string | null } | null } }> };
  };
  claims: { email?: string };
}): Promise<{ id: string; email: string }> {
  const email =
    context.claims?.email || (await context.supabase.auth.getUser()).data?.user?.email || null;
  if (!email) throw new Error("Your account has no email to charge");
  return { id: context.userId, email };
}

const planInput = (input: unknown) =>
  z.object({ amount: z.number().refine((a) => PLAN_AMOUNTS.some((p) => p === a)) }).parse(input);

export type Billing = {
  /** `unknown` when Stripe could not be reached. `problem` when a payment failed. */
  status: "none" | "trialing" | "active" | "problem" | "unknown";
  /** What the plan costs a month. */
  amount: number;
  /** When the free week or the paid month ends. */
  periodEnd: string | null;
  /** Cancelled, but open until periodEnd. */
  ending: boolean;
  /** They have not had a free week yet. */
  canTry: boolean;
  /** The plan the database lets them use right now, in dollars. 0 is none. */
  access: number;
};

/** What the signed-in member pays, checked with Stripe and saved for the database rules. */
export const getBilling = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Billing> => {
    let billing: Omit<Billing, "access"> = {
      status: "unknown",
      amount: 0,
      periodEnd: null,
      ending: false,
      canTry: false,
    };
    try {
      const { live, canTry } = await findMember(getStripe(), await memberFrom(context));
      billing = live
        ? { ...describe(live), canTry }
        : { status: "none", amount: 0, periodEnd: null, ending: false, canTry };
      await recordStripePlan(
        context.userId,
        billing.status === "active" || billing.status === "trialing"
          ? {
              amount: billing.amount,
              periodEnd: billing.periodEnd,
              trialing: billing.status === "trialing",
            }
          : null,
      );
    } catch (error) {
      // Members keep the plan already saved while Stripe is unreachable.
      logger.error("Could not check Stripe", {
        userId: context.userId,
        error: serializeError(error),
      });
    }

    const { data, error } = await context.supabase
      .from("member_plans")
      .select("monthly_amount, valid_until")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    const open = data && (!data.valid_until || new Date(data.valid_until).getTime() > Date.now());
    return { ...billing, access: open ? data.monthly_amount : 0 };
  });

/** Opens Stripe's card page for a plan. */
export const createStripeCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(planInput)
  .handler(async ({ data, context }) => ({
    url: await startCheckout(
      getStripe(),
      await memberFrom(context),
      data.amount,
      originFromRequest(),
    ),
  }));

/** Moves a member to another plan. */
export const changeStripePlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(planInput)
  .handler(async ({ data, context }) => {
    await changePlan(getStripe(), await memberFrom(context), data.amount);
    return { ok: true };
  });

/** Opens the Stripe Customer Portal so members can fix a card, see invoices or cancel. */
export const createStripePortal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const stripe = getStripe();
    const { customerId } = await findMember(stripe, await memberFrom(context));
    if (!customerId) throw new Error("You have no billing yet. Pick a plan first.");
    const session = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${originFromRequest()}/settings`,
    });
    return { url: session.url };
  });
