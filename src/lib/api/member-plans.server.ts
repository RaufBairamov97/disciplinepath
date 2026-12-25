/**
 * Records what a member pays. The database rules read this row to decide who
 * gets coaching, so only the server writes it.
 */
import { logger, serializeError } from "./logger.server";
import { serviceClient } from "./supabase.server";

/** Renewals can take a moment to settle, so access runs slightly past the period end. */
const GRACE_MS = 2 * 86_400_000;

/** Pass null when Stripe has no active subscription for the member. */
export async function recordStripePlan(
  userId: string,
  subscription: { amount: number; currentPeriodEnd: string | null } | null,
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

    const amount = Math.floor(subscription.amount);
    // A plan the coach set by hand stays unless the member pays for more.
    if (current?.source === "coach" && current.monthly_amount >= amount) return;

    const { error } = await admin.from("member_plans").upsert({
      user_id: userId,
      monthly_amount: amount,
      source: "stripe",
      valid_until: subscription.currentPeriodEnd
        ? new Date(new Date(subscription.currentPeriodEnd).getTime() + GRACE_MS).toISOString()
        : null,
    });
    if (error) throw new Error(error.message);
  } catch (error) {
    // Never block the billing screen because the plan row could not be saved.
    logger.error("Could not record the member plan", { userId, error: serializeError(error) });
  }
}
