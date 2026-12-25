import type { Payment } from "./dp-types";

export const TRIAL_DAYS = 7;
export const TRIAL_PROMO = "7-DAY-TRIAL";
const DAY_MS = 86_400_000;

export const isTrial = (p: Payment | null | undefined) => p?.promo === TRIAL_PROMO;

/** When the trial ends (null when not on a trial). */
export function trialEndsAt(p: Payment | null | undefined): Date | null {
  if (!p || !isTrial(p)) return null;
  const start = new Date(p.at).getTime();
  if (Number.isNaN(start)) return new Date(0);
  return new Date(start + TRIAL_DAYS * DAY_MS);
}

export function trialDaysLeft(p: Payment | null | undefined, now = Date.now()): number {
  const end = trialEndsAt(p);
  if (!end) return 0;
  return Math.max(0, Math.ceil((end.getTime() - now) / DAY_MS));
}

export const trialExpired = (p: Payment | null | undefined, now = Date.now()) => {
  const end = trialEndsAt(p);
  return !!end && end.getTime() <= now;
};

/** Paid members always have access; trial members only until the trial ends. */
export function hasAccess(p: Payment | null | undefined, now = Date.now()): boolean {
  if (!p) return false;
  if (isTrial(p)) return !trialExpired(p, now);
  return p.status === "paid" || p.status === "skipped";
}
