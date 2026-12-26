/** Building blocks for the simple white, black and gold screens. */
import * as React from "react";
import { Link } from "@tanstack/react-router";
import { Check, ChevronLeft, Minus, Plus } from "lucide-react";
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

export const PLAIN_TEXTAREA =
  "w-full resize-none rounded-2xl bg-neutral-100 p-4 text-base text-black placeholder:text-neutral-500 focus-visible:outline-2 focus-visible:outline-black";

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

const ROUND_BUTTON = cn(
  "flex size-12 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-black hover:bg-neutral-200 disabled:opacity-40",
  FOCUS,
);

/** A number with minus and plus. People can also type it. */
export function Stepper({
  id,
  label,
  unit,
  value,
  onChange,
  start,
  step = 1,
}: {
  id: string;
  label: string;
  unit?: string;
  value: string;
  onChange: (value: string) => void;
  /** Where the buttons start from while the box is empty. */
  start: number;
  step?: number;
}) {
  const move = (by: number) => {
    const now = Number(value);
    const next = value.trim() && Number.isFinite(now) ? now + by : start;
    onChange(String(Math.max(0, Math.round(next * 10) / 10)));
  };
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
      </label>
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label={`${label} down`}
          className={ROUND_BUTTON}
          onClick={() => move(-step)}
        >
          <Minus className="size-5" />
        </button>
        <div className="flex h-14 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-neutral-100 focus-within:outline-2 focus-within:outline-black">
          <input
            id={id}
            inputMode="decimal"
            autoComplete="off"
            value={value}
            onChange={(e) => onChange(e.target.value.replace(/[^0-9.]/g, "").slice(0, 5))}
            className="dp-wide w-24 bg-transparent text-center text-3xl text-black outline-none"
          />
          {unit && <span className="-ml-3 text-neutral-600">{unit}</span>}
        </div>
        <button
          type="button"
          aria-label={`${label} up`}
          className={ROUND_BUTTON}
          onClick={() => move(step)}
        >
          <Plus className="size-5" />
        </button>
      </div>
    </div>
  );
}

/** A row of choices under a short label. */
export function ChoiceRow<T extends string | number>({
  label,
  options,
  value,
  onPick,
  columns = 3,
}: {
  label: string;
  options: readonly (T | { value: T; label: string })[];
  value: T | null;
  onPick: (value: T) => void;
  columns?: 2 | 3 | 4;
}) {
  const id = React.useId();
  return (
    <div role="group" aria-labelledby={id}>
      <p id={id} className="mb-2 font-semibold">
        {label}
      </p>
      <div
        className={cn(
          "grid gap-2",
          columns === 2 ? "grid-cols-2" : columns === 3 ? "grid-cols-3" : "grid-cols-4",
        )}
      >
        {options.map((option) => {
          const item = typeof option === "object" ? option : { value: option, label: `${option}` };
          return (
            <Choice
              key={item.value}
              active={item.value === value}
              onClick={() => onPick(item.value)}
              className="px-1.5 text-[0.95rem] leading-tight"
            >
              {item.label}
            </Choice>
          );
        })}
      </div>
    </div>
  );
}

/** A check mark people tap to agree. */
export function Tick({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        "flex min-h-14 w-full items-center gap-4 rounded-2xl py-2 text-left text-black",
        FOCUS,
      )}
    >
      <span
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-lg",
          checked ? "bg-black text-gold" : "bg-neutral-200",
        )}
      >
        {checked && <Check className="size-5" strokeWidth={3} />}
      </span>
      <span>{children}</span>
    </button>
  );
}

/** Back button and progress bar at the top of a step. */
export function StepTop({
  step,
  steps,
  onBack,
}: {
  step: number;
  steps: number;
  onBack?: (() => void) | undefined;
}) {
  return (
    <div className="flex items-center gap-4">
      {onBack && (
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className={cn(ROUND_BUTTON, "size-11")}
        >
          <ChevronLeft className="size-5" />
        </button>
      )}
      <div
        role="progressbar"
        aria-label="Progress"
        aria-valuemin={1}
        aria-valuemax={steps}
        aria-valuenow={step}
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-100"
      >
        <div
          className="h-full rounded-full bg-black transition-[width] duration-300 motion-reduce:transition-none"
          style={{ width: `${(step / steps) * 100}%` }}
        />
      </div>
    </div>
  );
}

/** The big check mark after something worked. */
export function BigCheck() {
  return (
    <span className="mx-auto flex size-28 items-center justify-center rounded-full bg-black text-gold">
      <Check className="size-14" strokeWidth={2.5} aria-hidden />
    </span>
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
