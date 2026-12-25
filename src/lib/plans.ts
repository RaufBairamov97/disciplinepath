/** Monthly plans, in dollars. Coaching starts at COACHING_MIN. */
export const PLAN_AMOUNTS = [15, 30, 45, 75] as const;

/**
 * The database enforces this same limit (see the has_coaching function in
 * supabase/migrations). Change both together.
 */
export const COACHING_MIN = 45;

/** In-person sessions. The database enforces it too (has_booking). */
export const BOOKING_MIN = 75;

/** In-person sessions included each month. The database enforces it too. */
export const SESSIONS_PER_MONTH = 5;

export type MemberPlan = { monthlyAmount: number; validUntil: string | null };

export function planCovers(
  plan: MemberPlan | null | undefined,
  minimum: number,
  now = Date.now(),
): boolean {
  if (!plan || plan.monthlyAmount < minimum) return false;
  return !plan.validUntil || new Date(plan.validUntil).getTime() > now;
}
