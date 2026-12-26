/** Monthly plans, in dollars. Coaching starts at COACHING_MIN. */
export const PLANS = [
  { amount: 15, name: "Workouts", body: "Your training plan" },
  { amount: 30, name: "Workouts + Nutrition", body: "Training and food" },
  { amount: 45, name: "Coaching", body: "Adds check-ins and messages with your coach" },
  { amount: 125, name: "Full Access", body: "Adds training in person" },
] as const;

export const PLAN_AMOUNTS = PLANS.map((plan) => plan.amount);

/** Meals and the food log. */
export const NUTRITION_MIN = 30;

/** The most a free week opens, whatever plan they picked. */
export const TRIAL_MAX = NUTRITION_MIN;

/**
 * The database enforces this same limit (see the has_coaching function in
 * supabase/migrations). Change both together.
 */
export const COACHING_MIN = 45;

/** In-person sessions. The database enforces it too (has_booking). */
export const BOOKING_MIN = 125;

/** In-person sessions included each month. The database enforces it too. */
export const SESSIONS_PER_MONTH = 20;
