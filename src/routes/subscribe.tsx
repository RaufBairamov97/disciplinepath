import * as React from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { LoadingScreen } from "@/components/dp/app-shell";
import { MAIN_BUTTON, SplitScreen } from "@/components/dp/plain";
import { PlanPicker } from "@/components/dp/plan-picker";
import { useDP } from "@/lib/dp-store";
import { hasAccess, isTrial, trialExpired, TRIAL_PROMO } from "@/lib/dp-access";
import { DEFAULT_CHOICE, readJoinChoice, saveJoinChoice } from "@/lib/join-choice";
import { priceIdForAmount } from "@/lib/stripe-prices";
import { createStripeCheckout, createStripePortal } from "@/lib/stripe.functions";
import { useSubscription } from "@/hooks/use-subscription";

export const Route = createFileRoute("/subscribe")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Pick your plan — DP" },
      {
        name: "description",
        content: "Workouts, nutrition, coaching or full access. Start with a free week.",
      },
      { property: "og:title", content: "Pick your plan — DP" },
      {
        property: "og:description",
        content: "Workouts, nutrition, coaching or full access. Start with a free week.",
      },
    ],
  }),
  component: SubscribePage,
});

function SubscribePage() {
  const { ready, authReady, state, setPayment } = useDP();
  const navigate = useNavigate();
  const [amount, setAmount] = React.useState<number>(DEFAULT_CHOICE.amount);
  const [busy, setBusy] = React.useState(false);
  const { active, subscription, refetch } = useSubscription(state.user?.id);
  const [awaiting, setAwaiting] = React.useState(false);

  React.useEffect(() => {
    if (new URLSearchParams(window.location.search).get("checkout") === "success")
      setAwaiting(true);
  }, []);

  // A real, confirmed Stripe subscription unlocks the dashboard.
  React.useEffect(() => {
    if (!active || !subscription || !state.user) return;
    setPayment({
      status: "paid",
      amount: subscription.amount ?? amount,
      promo: null,
      method: "subscription",
      at: new Date().toISOString(),
    });
    if (awaiting) {
      toast.success("Payment confirmed. Welcome to DP.");
      navigate({ to: "/dashboard" });
    }
  }, [active, subscription, state.user, setPayment, navigate, awaiting, amount]);

  // Set when the free week starts here, so new people go on to the questionnaire.
  const joining = React.useRef(false);

  const startTrial = React.useCallback(() => {
    joining.current = true;
    setPayment({
      status: "paid",
      amount: 0,
      promo: TRIAL_PROMO,
      method: "7-day free trial",
      at: new Date().toISOString(),
    });
    toast.success("Your free week has started.");
  }, [setPayment]);

  React.useEffect(() => {
    if (!ready || !authReady) return;
    if (!state.user) {
      navigate({ to: "/auth" });
      return;
    }
    const { payment, onboarding } = state.client;
    if (hasAccess(payment) && !awaiting) {
      navigate({ to: joining.current && !onboarding ? "/onboarding" : "/dashboard" });
      return;
    }
    // They already pressed "Start free week" before making the account.
    const choice = readJoinChoice();
    if (!choice || payment) return;
    setAmount(choice.amount);
    if (choice.startTrial && !awaiting) {
      saveJoinChoice({ ...choice, startTrial: false });
      startTrial();
    }
  }, [ready, authReady, state, navigate, awaiting, startTrial]);

  if (!ready || !authReady) return <LoadingScreen label="Loading your plan…" />;

  const trialUsed = isTrial(state.client.payment);
  const trialOver = trialExpired(state.client.payment);

  const pay = async () => {
    if (!state.user) return;
    const priceId = priceIdForAmount(amount);
    if (!priceId) {
      toast.error("Paying for this plan isn't open yet. Pick another plan for now.");
      return;
    }
    setBusy(true);
    try {
      const { url } = await createStripeCheckout({ data: { priceId } });
      window.location.assign(url);
    } catch (e) {
      toast.error("Checkout couldn't open. Please try again.", {
        description: e instanceof Error ? e.message : undefined,
      });
      setBusy(false);
    }
  };

  const manage = async () => {
    setBusy(true);
    try {
      const { url } = await createStripePortal();
      window.location.assign(url);
    } catch (e) {
      toast.error("Billing portal couldn't open.", {
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <SplitScreen brandBar>
      <div className="flex flex-1 flex-col lg:justify-center">
        <h1 className="dp-wide text-3xl xl:text-4xl">
          {trialOver ? "Your free week is over" : "Pick your plan"}
        </h1>
        {awaiting ? (
          <p role="status" className="mt-4 text-neutral-600">
            Confirming your payment. This usually takes a few seconds.
          </p>
        ) : (
          <>
            <div className="mt-6">
              <PlanPicker amount={amount} onPick={setAmount} />
            </div>
            <p className="mt-4 text-center text-neutral-600">
              {trialUsed ? "Per month. Cancel anytime." : "Per month, after 7 free days"}
            </p>
            <div className="mt-auto grid gap-3 pt-8 lg:mt-0">
              {active ? (
                <button
                  type="button"
                  className={MAIN_BUTTON}
                  disabled={busy}
                  onClick={() => void manage()}
                >
                  {busy ? "Opening…" : "Manage billing"}
                </button>
              ) : trialUsed ? (
                <button
                  type="button"
                  className={MAIN_BUTTON}
                  disabled={busy}
                  onClick={() => void pay()}
                >
                  {busy ? "Opening checkout…" : `Continue for $${amount} a month`}
                </button>
              ) : (
                <button type="button" className={MAIN_BUTTON} onClick={startTrial}>
                  Start free week
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </SplitScreen>
  );
}
