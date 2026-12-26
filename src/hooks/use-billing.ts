import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/lib/auth-context";
import { TRIAL_DAYS, TRIAL_PROMO } from "@/lib/dp-access";
import { useDP } from "@/lib/dp-store";
import { getBilling } from "@/lib/stripe.functions";

const DAY_MS = 86_400_000;

/** The signed-in member's plan. `fast` is for right after the card page. */
export function useBilling({ fast = false }: { fast?: boolean } = {}) {
  const { user } = useAuth();
  const check = useServerFn(getBilling);
  return useQuery({
    queryKey: ["my", "billing", user?.id],
    enabled: Boolean(user),
    staleTime: fast ? 0 : 60_000,
    refetchInterval: fast ? 2_500 : 5 * 60_000,
    refetchOnWindowFocus: true,
    queryFn: () => check(),
  });
}

/** Keeps what this device remembers about the plan equal to what the server says. */
export function BillingSync() {
  const { user } = useAuth();
  const { ready, authReady, state, setPayment, clearPayment } = useDP();
  const billing = useBilling().data;
  const payment = state.client.payment;
  const isMember =
    ready && authReady && user?.id === state.user?.id && state.user?.role === "client";

  React.useEffect(() => {
    if (!isMember || !billing) return;
    if (billing.access === 0) {
      if (payment && billing.status !== "unknown") clearPayment();
      return;
    }
    const trial = billing.status === "trialing";
    const next = {
      status: "paid" as const,
      amount: billing.amount || billing.access,
      promo: trial ? TRIAL_PROMO : null,
      method: "plan",
      at:
        trial && billing.periodEnd
          ? new Date(new Date(billing.periodEnd).getTime() - TRIAL_DAYS * DAY_MS).toISOString()
          : (payment?.at ?? new Date().toISOString()),
    };
    if (
      payment?.amount !== next.amount ||
      payment.promo !== next.promo ||
      payment.method !== next.method ||
      payment.at !== next.at
    ) {
      setPayment(next);
    }
  }, [isMember, billing, payment, setPayment, clearPayment]);

  return null;
}
