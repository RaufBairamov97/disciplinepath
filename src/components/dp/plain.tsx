/** Building blocks for the simple white, black and gold screens. */
import * as React from "react";
import { Link } from "@tanstack/react-router";
import { SportsWall } from "@/components/dp/sports-wall";
import { cn } from "@/lib/utils";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black disabled:cursor-not-allowed";

export const MAIN_BUTTON = cn(
  "flex min-h-16 w-full items-center justify-center rounded-full bg-black px-6 text-lg font-semibold text-gold transition-opacity hover:opacity-90 disabled:bg-neutral-200 disabled:text-neutral-500 disabled:opacity-100",
  FOCUS,
);

export const SOFT_BUTTON = cn(
  "flex min-h-14 w-full items-center justify-center rounded-full bg-neutral-100 px-4 font-semibold transition-colors hover:bg-neutral-200 disabled:opacity-60",
  FOCUS,
);

/** A choice that turns black and gold when picked. */
export function Choice({
  active,
  className,
  children,
  ...props
}: { active: boolean } & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        "min-h-14 rounded-2xl px-3 font-semibold transition-colors",
        active ? "bg-black text-gold" : "bg-neutral-100 text-black hover:bg-neutral-200",
        FOCUS,
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function PlainField({
  label,
  id,
  ...props
}: { label: string; id: string } & React.ComponentProps<"input">) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      <input
        id={id}
        className="h-14 w-full rounded-2xl bg-neutral-100 px-4 text-base text-black placeholder:text-neutral-500 focus-visible:outline-2 focus-visible:outline-black"
        {...props}
      />
    </div>
  );
}

/**
 * Sports on the left and the page on the right on a computer; just the page on
 * a phone. `light` gives shared components their light colors in either theme.
 */
export function SplitScreen({
  brandBar,
  children,
}: {
  /** Show DISCIPLINE above the page on phones. */
  brandBar?: boolean;
  children: React.ReactNode;
}) {
  return (
    <main className="light min-h-dvh bg-white text-black lg:grid lg:h-dvh lg:grid-cols-[1.7fr_1fr]">
      <SportsWall className="hidden h-full lg:block" />
      <div className="flex min-h-dvh flex-col lg:min-h-0 lg:overflow-y-auto">
        {brandBar && (
          <div className="bg-black px-6 py-6 lg:hidden">
            <Link to="/" className="dp-wide text-[2rem] uppercase text-gold">
              Discipline
            </Link>
          </div>
        )}
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-6 pb-6 pt-7 lg:max-w-none lg:px-12 lg:py-10 xl:px-16">
          {children}
        </div>
      </div>
    </main>
  );
}
