/** Monthly plans, in dollars. Coaching starts at COACHING_MIN. */
export const PLAN_AMOUNTS = [15, 30, 45, 75] as const;

/**
 * The database enforces this same limit (see the has_coaching function in
 * supabase/migrations). Change both together.
 */
export const COACHING_MIN = 45;

export type MemberPlan = { monthlyAmount: number; validUntil: string | null };

export function includesCoaching(plan: MemberPlan | null | undefined, now = Date.now()): boolean {
  if (!plan || plan.monthlyAmount < COACHING_MIN) return false;
  return !plan.validUntil || new Date(plan.validUntil).getTime() > now;
}
