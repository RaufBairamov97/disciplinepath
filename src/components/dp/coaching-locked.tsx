import * as React from "react";
import { Link } from "@tanstack/react-router";
import { Lock } from "lucide-react";
import { COACHING_MIN } from "@/lib/plans";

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
  return (
    <div className="relative overflow-hidden border border-border bg-card">
      <div inert aria-hidden className="pointer-events-none select-none p-5 blur-[6px]">
        {children}
      </div>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/60 p-5 text-center">
        <Lock className="h-5 w-5" aria-hidden />
        <p className="text-sm font-medium">
          {feature}: from ${from} a month
        </p>
        <p className="max-w-xs text-sm text-muted-foreground">
          Your training stays open either way. See your plan under Billing in{" "}
          <Link to="/settings" className="underline underline-offset-4">
            Settings
          </Link>
          .
        </p>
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
