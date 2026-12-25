import * as React from "react";
import { Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useDailyQuote } from "@/lib/daily-motivation";
import { cn } from "@/lib/utils";
import { DISCIPLINE_EXPANSIONS, DO_IT_BANNERS, MOTIVATION_LINES, rotate } from "@/lib/motivation";

/** Static DP wordmark. Never animates. */
export function DPMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "dp-display inline-flex items-center justify-center border border-border bg-foreground px-2 py-0.5 text-sm font-black tracking-[0.18em] text-background",
        className,
      )}
      aria-label="DP"
    >
      DP
    </span>
  );
}

/** Day index — everything below is stable for the whole day, nothing animates. */
function dayIndex() {
  return Math.floor(Date.now() / 86_400_000);
}

/**
 * The ONLY place motivation acronyms and micro-doses appear.
 * One static card on the dashboard: DP acronym set, a DISCIPLINE letter,
 * one DO IT / ACT line and one motivation line — fixed for the day.
 */
export function DailyMotivationCard({ className }: { className?: string }) {
  const i = dayIndex();
  const letterLine = rotate(DISCIPLINE_EXPANSIONS, i);
  const banner = rotate(DO_IT_BANNERS, i);
  const letter = letterLine.charAt(0);
  const {
    data: quote = {
      quoteText: rotate(MOTIVATION_LINES, i),
      author: "DP",
      dateKey: undefined as string | undefined,
    },
  } = useDailyQuote();

  const shareQuote = React.useCallback(async () => {
    const text = `“${quote.quoteText}” — ${quote.author}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Today's DP focus", text });
        return;
      }
      await navigator.clipboard.writeText(text);
      toast.success("Daily focus copied.");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      toast.error("Could not share this focus.");
    }
  }, [quote.author, quote.quoteText]);

  return (
    <section
      className={cn("border border-border bg-card p-5", className)}
      aria-label="Daily DP focus"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="dp-kicker">Daily focus</p>
        <div className="flex items-center gap-2">
          <span className="dp-display text-[11px] font-bold tracking-[0.28em] text-muted-foreground">
            DP · DISC · DISCIP · SD
          </span>
          <span className="border border-border px-2 py-0.5 text-[11px] font-semibold tabular-nums text-muted-foreground">
            {quote.dateKey ?? new Date().toISOString().slice(0, 10)}
          </span>
        </div>
      </div>

      <div className="mt-4 flex items-start gap-3">
        <span className="dp-display flex h-10 w-10 shrink-0 items-center justify-center border border-border bg-foreground text-base font-black text-background">
          {letter}
        </span>
        <p className="dp-display text-lg font-bold leading-snug text-foreground">
          {letterLine.slice(4)}
        </p>
      </div>

      <div className="mt-4 flex items-center gap-3 border border-border bg-surface px-3 py-2">
        <span className="dp-display shrink-0 border border-border px-2 py-0.5 text-[11px] font-black tracking-[0.2em] text-foreground">
          {banner.tag}
        </span>
        <p className="text-sm font-semibold text-foreground">{banner.line}</p>
      </div>

      <div className="mt-4 flex items-end justify-between gap-4 border-t border-border pt-4">
        <blockquote className="max-w-2xl">
          <p className="text-sm font-semibold leading-relaxed text-foreground">
            “{quote.quoteText}”
          </p>
          <footer className="mt-1 text-xs text-muted-foreground">— {quote.author}</footer>
        </blockquote>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-11 w-11 shrink-0"
          onClick={() => void shareQuote()}
          aria-label="Share today's motivation"
          title="Share today's motivation"
        >
          <Share2 className="h-4 w-4" />
        </Button>
      </div>
    </section>
  );
}

/** Backward-compatible name for existing imports. */
export const DailyFocus = DailyMotivationCard;

export function MotivationSplash({ label = "Loading DP…" }: { label?: string }) {
  const { data: quote } = useDailyQuote();

  return (
    <div
      className="flex min-h-screen items-center justify-center bg-background px-6"
      role="status"
      aria-live="polite"
    >
      <div className="w-full max-w-lg text-center">
        <DPMark className="px-3 py-1 text-base" />
        <blockquote className="mt-7">
          <p className="dp-display text-2xl font-black leading-tight text-foreground sm:text-3xl">
            “{quote.quoteText}”
          </p>
          <footer className="mt-3 text-xs font-semibold uppercase text-muted-foreground">
            — {quote.author}
          </footer>
        </blockquote>
        <div className="mx-auto mt-8 h-px w-16 overflow-hidden bg-border">
          <div className="h-full w-full origin-left animate-pulse bg-foreground motion-reduce:animate-none" />
        </div>
        <p className="mt-3 text-sm text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}
