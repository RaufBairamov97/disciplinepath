/**
 * Records what a member pays. The database rules read this row to decide who
 * gets coaching, so only the server writes it.
 */
import { TRIAL_MAX } from "@/lib/plans";
import { logger, serializeError } from "./logger.server";
import { serviceClient } from "./supabase.server";

/** Renewals can take a moment to settle, so access runs slightly past the period end. */
const GRACE_MS = 2 * 86_400_000;

/**
 * Pass null when Stripe has no active subscription for the member. In the free
 * week, coaching and in-person sessions stay closed whatever plan they picked.
 */
export async function recordStripePlan(
  userId: string,
  subscription: { amount: number; periodEnd: string | null; trialing: boolean } | null,
): Promise<void> {
  try {
    const admin = serviceClient();
    const { data: current, error: readError } = await admin
      .from("member_plans")
      .select("monthly_amount, source")
      .eq("user_id", userId)
      .maybeSingle();
    if (readError) throw new Error(readError.message);

    if (!subscription) {
      // Only a plan that came from Stripe ends with Stripe.
      if (current?.source !== "stripe" || current.monthly_amount === 0) return;
      const { error } = await admin
        .from("member_plans")
        .update({ monthly_amount: 0, valid_until: null })
        .eq("user_id", userId);
      if (error) throw new Error(error.message);
      return;
    }

    const paid = Math.floor(subscription.amount);
    const amount = subscription.trialing ? Math.min(paid, TRIAL_MAX) : paid;
    // A plan they have without Stripe stays unless they pay for more.
    if (current && current.source !== "stripe" && current.monthly_amount >= amount) return;

    const { error } = await admin.from("member_plans").upsert({
      user_id: userId,
      monthly_amount: amount,
      source: "stripe",
      valid_until: subscription.periodEnd
        ? new Date(new Date(subscription.periodEnd).getTime() + GRACE_MS).toISOString()
        : null,
    });
    if (error) throw new Error(error.message);
  } catch (error) {
    // Never block the billing screen because the plan row could not be saved.
    logger.error("Could not record the member plan", { userId, error: serializeError(error) });
  }
}
