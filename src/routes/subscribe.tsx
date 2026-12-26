import * as React from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { LoadingScreen } from "@/components/dp/app-shell";
import { MAIN_BUTTON, SOFT_BUTTON, SplitScreen } from "@/components/dp/plain";
import { PlanPicker } from "@/components/dp/plan-picker";
import { useBilling } from "@/hooks/use-billing";
import { TRIAL_DAYS } from "@/lib/dp-access";
import { useDP } from "@/lib/dp-store";
import { DEFAULT_CHOICE, readJoinChoice } from "@/lib/join-choice";
import { BOOKING_MIN, COACHING_MIN, PLAN_AMOUNTS, PLANS } from "@/lib/plans";
import { changeStripePlan, createStripeCheckout, createStripePortal } from "@/lib/stripe.functions";
import { dateLocale } from "@/lib/i18n";

export const Route = createFileRoute("/subscribe")({
  staticData: { sitemap: false },
  validateSearch: z.object({
    /** Stripe sends people back here after the card page. */
    checkout: z.literal("success").optional().catch(undefined),
    /** Members choosing another plan. */
    change: z.boolean().optional().catch(undefined),
    /** The plan to start on. */
    plan: z
      .number()
      .refine((p) => PLAN_AMOUNTS.some((a) => a === p))
      .optional()
      .catch(undefined),
  }),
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

const day = (at: string | number) =>
  new Date(at).toLocaleDateString(dateLocale(), { month: "long", day: "numeric" });

function SubscribePage() {
  const { ready, authReady, state } = useDP();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { checkout, change, plan } = Route.useSearch();
  const awaiting = checkout === "success";
  const billing = useBilling({ fast: awaiting });
  const [picked, setPicked] = React.useState<number | null>(plan ?? null);
  const [reviewing, setReviewing] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  const signedIn = ready && authReady && state.user;
  const access = billing.data?.access ?? 0;

  React.useEffect(() => {
    if (!ready || !authReady) return;
    if (!state.user) navigate({ to: "/auth" });
    else if (state.user.role === "coach") navigate({ to: "/coach" });
    else if (access > 0 && !change) {
      navigate({ to: state.client.onboarding ? "/dashboard" : "/onboarding", replace: true });
    }
  }, [ready, authReady, state, access, change, navigate]);

  // They picked a plan before making the account, so only the card is left.
  React.useEffect(() => {
    const choice = signedIn && !change ? readJoinChoice() : null;
    if (!choice) return;
    setPicked((now) => now ?? choice.amount);
    if (choice.startTrial) setReviewing(true);
  }, [signedIn, change]);

  if (!signedIn || billing.isLoading || (access > 0 && !change)) {
    return <LoadingScreen label="Loading your plan…" />;
  }

  const open = async (page: () => Promise<{ url: string }>) => {
    setBusy(true);
    try {
      window.location.assign((await page()).url);
    } catch (e) {
      toast.error("That page could not open.", {
        description: e instanceof Error ? e.message : undefined,
      });
      setBusy(false);
    }
  };
  const billingPage = (label: string, main = false) => (
    <button
      type="button"
      className={main ? MAIN_BUTTON : SOFT_BUTTON}
      disabled={busy}
      onClick={() => void open(() => createStripePortal())}
    >
      {busy ? "Opening…" : label}
    </button>
  );

  const data = billing.data;
  if (awaiting) {
    return (
      <Page title="Almost there">
        <p role="status" className="mt-4 text-lg text-neutral-600">
          Checking with Stripe. This takes a few seconds.
        </p>
      </Page>
    );
  }
  if (!data || data.status === "unknown") {
    return (
      <Page title="Pick your plan">
        <p role="alert" className="mt-4 text-lg text-neutral-600">
          Payments can&apos;t be reached right now. Try again in a minute.
        </p>
        <Bottom>
          <button type="button" className={MAIN_BUTTON} onClick={() => void billing.refetch()}>
            Try again
          </button>
        </Bottom>
      </Page>
    );
  }
  if (data.status === "problem") {
    return (
      <Page title="Your card didn't work">
        <p className="mt-4 text-lg text-neutral-600">
          Add a new card and everything opens again. Nothing you saved is lost.
        </p>
        <Bottom>{billingPage("Fix my card", true)}</Bottom>
      </Page>
    );
  }

  const hasPlan = data.status === "active" || data.status === "trialing";
  const current = hasPlan ? data.amount : access;
  const amount = picked ?? (current || DEFAULT_CHOICE.amount);

  if (hasPlan) {
    const saveChange = async () => {
      setBusy(true);
      try {
        await changeStripePlan({ data: { amount } });
        await queryClient.invalidateQueries({ queryKey: ["my", "billing"] });
        toast.success("Your plan is changed.");
        navigate({ to: "/dashboard" });
      } catch (e) {
        toast.error("Your plan was not changed.", {
          description: e instanceof Error ? e.message : undefined,
        });
        setBusy(false);
      }
    };
    return (
      <Page title="Change your plan" back={<BackLink />}>
        <div className="mt-6">
          <PlanPicker amount={amount} onPick={setPicked} />
        </div>
        <p className="mt-4 text-center text-neutral-600" aria-live="polite">
          {data.ending
            ? `Your plan ends on ${day(data.periodEnd ?? Date.now())}. Keep it under Manage billing to change it.`
            : amount === data.amount
              ? "This is your plan now."
              : data.status === "trialing"
                ? `Nothing today. $${amount} a month from ${day(data.periodEnd ?? Date.now())}.`
                : amount > data.amount
                  ? "You pay the difference for the rest of this month today."
                  : "The difference comes off your next bill."}
        </p>
        <Bottom>
          <button
            type="button"
            className={MAIN_BUTTON}
            disabled={busy || data.ending || amount === data.amount}
            onClick={() => void saveChange()}
          >
            {busy ? "One moment…" : `Change to $${amount} a month`}
          </button>
          {billingPage("Manage billing")}
        </Bottom>
      </Page>
    );
  }

  if (!reviewing) {
    return (
      <Page
        title={data.canTry ? "Pick your plan" : "Welcome back"}
        back={change ? <BackLink /> : undefined}
      >
        <div className="mt-6">
          <PlanPicker amount={amount} onPick={setPicked} />
        </div>
        <p className="mt-4 text-center text-neutral-600">
          {data.canTry ? `Per month, after ${TRIAL_DAYS} free days` : "Per month. Cancel any time."}
        </p>
        <Bottom>
          <button type="button" className={MAIN_BUTTON} onClick={() => setReviewing(true)}>
            Next
          </button>
        </Bottom>
      </Page>
    );
  }

  const name = PLANS.find((p) => p.amount === amount)?.name;
  const firstBill = day(Date.now() + TRIAL_DAYS * 86_400_000);
  return (
    <Page title={data.canTry ? `${TRIAL_DAYS} days free` : (name ?? "")}>
      <dl className="mt-6 divide-y divide-neutral-200 text-lg">
        <Row name="Today" value={data.canTry ? "$0" : `$${amount}`} strong />
        {data.canTry && <Row name={firstBill} value={`$${amount}`} strong />}
        <Row name={data.canTry ? (name ?? "") : "After that"} value={`$${amount} every month`} />
      </dl>
      <p className="mt-5 text-neutral-600">
        {data.canTry
          ? `Your card is charged $${amount} on ${firstBill}, then every month until you cancel. Cancel before ${firstBill} and you pay nothing.`
          : `Your card is charged $${amount} today, then every month until you cancel.`}
        {data.canTry &&
          amount >= COACHING_MIN &&
          (amount >= BOOKING_MIN
            ? " Coaching and in-person sessions open after the free week."
            : " Coaching opens after the free week.")}
      </p>
      <Bottom>
        <button
          type="button"
          className={MAIN_BUTTON}
          disabled={busy}
          onClick={() => void open(() => createStripeCheckout({ data: { amount } }))}
        >
          {busy ? "Opening…" : data.canTry ? "Add card and start" : "Add card and pay"}
        </button>
        <button
          type="button"
          className={SOFT_BUTTON}
          disabled={busy}
          onClick={() => setReviewing(false)}
        >
          Change plan
        </button>
        <p className="text-center text-sm text-neutral-600">
          The card page is by Stripe. We never see your card.{" "}
          <Link to="/terms" className="underline underline-offset-4">
            Terms
          </Link>
        </p>
      </Bottom>
    </Page>
  );
}

function Page({
  title,
  back,
  children,
}: {
  title: string;
  back?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <SplitScreen brandBar>
      {back}
      <div className="flex flex-1 flex-col lg:justify-center">
        <h1 className="dp-wide text-3xl xl:text-4xl">{title}</h1>
        {children}
      </div>
    </SplitScreen>
  );
}

const BackLink = () => (
  <Link
    to="/dashboard"
    className="-ml-2 mb-3 flex min-h-11 items-center gap-1 self-start pr-3 font-semibold"
  >
    <ChevronLeft className="size-5" aria-hidden /> Back
  </Link>
);

const Bottom = ({ children }: { children: React.ReactNode }) => (
  <div className="mt-auto grid gap-3 pt-8 lg:mt-0">{children}</div>
);

const Row = ({ name, value, strong }: { name: string; value: string; strong?: boolean }) => (
  <div className={strong ? "flex justify-between py-4 font-bold" : "flex justify-between py-4"}>
    <dt>{name}</dt>
    <dd>{value}</dd>
  </div>
);
