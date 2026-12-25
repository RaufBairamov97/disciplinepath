import * as React from "react";
import { checkStripeSubscription } from "@/lib/stripe.functions";
import { useServerFn } from "@tanstack/react-start";

export type StripeSubscription = {
  subscribed: boolean;
  amount: number | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
};

export function isSubscriptionActive(s: StripeSubscription | null): boolean {
  if (!s || !s.subscribed) return false;
  if (!s.currentPeriodEnd) return true;
  return new Date(s.currentPeriodEnd).getTime() > Date.now();
}

/** Live view of the signed-in user's Stripe subscription (auto-refreshes). */
export function useSubscription(userId: string | null | undefined) {
  const check = useServerFn(checkStripeSubscription);
  const [sub, setSub] = React.useState<StripeSubscription | null>(null);
  const [loading, setLoading] = React.useState(true);

  const refetch = React.useCallback(async () => {
    if (!userId) {
      setSub(null);
      setLoading(false);
      return;
    }
    try {
      const data = await check();
      setSub(data);
    } catch (e) {
      console.error("Subscription check failed:", e);
    } finally {
      setLoading(false);
    }
  }, [userId, check]);

  React.useEffect(() => {
    void refetch();
    if (!userId) return;
    const interval = window.setInterval(() => void refetch(), 60_000);
    const onFocus = () => void refetch();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [userId, refetch]);

  return { subscription: sub, active: isSubscriptionActive(sub), loading, refetch };
}
