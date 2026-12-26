import * as React from "react";
import { Link } from "@tanstack/react-router";
import { Lock } from "lucide-react";
import { MAIN_BUTTON } from "@/components/dp/plain";
import { useBilling } from "@/hooks/use-billing";
import { COACHING_MIN } from "@/lib/plans";
import { cn } from "@/lib/utils";

/**
 * Shows what a coaching feature looks like, blurred, when the member's plan
 * does not include it. Pass sample content only: a blur hides nothing from
 * someone who inspects the page.
 */
export function CoachingLocked({
  feature,
  from = COACHING_MIN,
  children,
}: {
  feature: string;
  from?: number;
  children: React.ReactNode;
}) {
  const billing = useBilling().data;
  const opensSoon = billing?.status === "trialing" && billing.amount >= from;
  return (
    <div className="relative min-h-72 overflow-hidden rounded-3xl bg-muted">
      <div inert aria-hidden className="pointer-events-none select-none p-5 blur-[6px]">
        {children}
      </div>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-background/60 p-5 text-center">
        <Lock className="size-8" aria-hidden />
        <p className="text-lg font-semibold">
          {opensSoon
            ? `${feature}: opens after your free week`
            : `${feature}: from $${from} a month`}
        </p>
        {!opensSoon && (
          <Link
            to="/subscribe"
            search={{ change: true, plan: from }}
            className={cn(MAIN_BUTTON, "w-auto px-10")}
          >
            See plans
          </Link>
        )}
      </div>
    </div>
  );
}

/** Made-up rows for the blurred previews. */
export function SampleRows({ rows }: { rows: string[] }) {
  return (
    <ul className="space-y-3">
      {rows.map((row) => (
        <li key={row} className="border border-border bg-surface p-4 text-sm">
          {row}
        </li>
      ))}
    </ul>
  );
}
