/** The pieces both home screens are made of: one photo card and a grid of big buttons. */
import * as React from "react";
import { Link, type LinkProps } from "@tanstack/react-router";
import { ChevronRight, Lock, type LucideIcon } from "lucide-react";
import { MAIN_BUTTON } from "@/components/dp/plain";
import { cn } from "@/lib/utils";

export function PhotoCard({
  photo,
  small,
  title,
  detail,
  button,
  link,
}: {
  photo: string;
  small: string;
  title: string;
  detail: string;
  button: string;
  link: LinkProps;
}) {
  return (
    <Link
      {...link}
      className="relative flex min-h-[25rem] flex-col justify-end overflow-hidden rounded-3xl bg-black p-5 text-white focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-gold lg:min-h-[30rem] lg:p-8"
    >
      <img src={photo} alt="" className="absolute inset-0 h-full w-full object-cover object-top" />
      <span className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
      <span className="relative font-semibold">{small}</span>
      <span className="dp-wide relative mt-1.5 text-3xl lg:text-4xl">{title}</span>
      <span className="relative mt-2 text-neutral-200">{detail}</span>
      <span className="relative mt-4 flex min-h-14 items-center justify-center rounded-full bg-black text-lg font-semibold text-gold ring-1 ring-gold">
        {button}
      </span>
    </Link>
  );
}

export function HomeTile({
  icon: Icon,
  name,
  status,
  link,
  waiting = 0,
  locked = false,
}: {
  icon: LucideIcon;
  name: string;
  status: string;
  link: LinkProps;
  /** Shown as a gold number, for things that need an answer. */
  waiting?: number | undefined;
  locked?: boolean;
}) {
  return (
    <Link
      {...link}
      className="relative flex min-h-32 flex-col rounded-3xl bg-muted p-4 text-foreground transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground lg:p-5"
    >
      <Icon className="size-7" strokeWidth={1.75} aria-hidden />
      {locked ? (
        <Lock className="absolute right-4 top-4 size-5 text-muted-foreground" aria-label="Locked" />
      ) : (
        waiting > 0 && (
          <span className="absolute right-4 top-4 flex h-8 min-w-8 items-center justify-center rounded-full bg-black px-2 font-bold text-gold">
            {waiting}
          </span>
        )
      )}
      <span className="mt-auto pt-4 text-lg font-bold leading-tight">{name}</span>
      <span className="text-sm text-muted-foreground">{status}</span>
    </Link>
  );
}

export function HomeRow({
  children,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn(
        "flex min-h-14 w-full items-center justify-between gap-3 border-b border-border text-left font-semibold focus-visible:outline-2",
        className,
      )}
      {...props}
    >
      {children}
      <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
    </button>
  );
}

export function CouldNotLoad({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="mt-6 rounded-3xl bg-muted p-6">
      <p className="text-lg font-semibold">Your plan could not load. Check your internet.</p>
      <button type="button" className={`${MAIN_BUTTON} mt-4 sm:max-w-60`} onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}
