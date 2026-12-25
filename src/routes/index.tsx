import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  ClipboardCheck,
  Dumbbell,
  LineChart,
  MessageSquare,
  Moon,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { DPMark } from "@/components/dp/motivation";
import { useDP } from "@/lib/dp-store";
import { useTheme } from "@/lib/theme";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "DP — Discipline-First Coaching Platform" },
      {
        name: "description",
        content:
          "DP is a coaching platform for athletes: onboarding, macro targets, tailored workouts, weekly check-ins and a coach admin console.",
      },
      { property: "og:title", content: "DP — Discipline-First Coaching Platform" },
      {
        property: "og:description",
        content:
          "Onboarding, macros, tailored training, weekly check-ins and coach review — built around discipline, not hype.",
      },
    ],
  }),
  component: Landing,
});

const FEATURES = [
  {
    icon: ClipboardCheck,
    title: "Onboarding that matters",
    body: "Goal, sport, body metrics, sleep, body type — plus a full medical history so programming respects your joints, fractures, asthma and medication.",
  },
  {
    icon: ShieldCheck,
    title: "Signed before you start",
    body: "A full-screen health disclaimer and liability waiver with a real e-signature. No access until it's signed.",
  },
  {
    icon: Dumbbell,
    title: "Training that adapts",
    body: "Sessions rebuild themselves around your injuries and conditions, with rest timers that keep you honest.",
  },
  {
    icon: LineChart,
    title: "Weekly check-ins",
    body: "Weight, photos and 1-10 ratings for energy, hunger and recovery. Trends, not vibes.",
  },
  {
    icon: MessageSquare,
    title: "Direct to coach",
    body: "Toggle DMs on and talk to your coach inside the platform.",
  },
  {
    icon: DPIconPlaceholder,
    title: "Discipline engine",
    body: "DP · DISC · DISCIP · SD rotate across the app, with DISCIPLINE expansions and DO IT / ACT prompts.",
  },
];

function DPIconPlaceholder(props: { className?: string }) {
  return (
    <span className={props.className} aria-hidden>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="h-full w-full"
      >
        <path d="M4 4h7a6 6 0 0 1 0 12H4z" />
        <path d="M4 20h16" />
      </svg>
    </span>
  );
}

function Landing() {
  const { state } = useDP();
  const { theme, toggleTheme } = useTheme();
  const startTo = state.user ? ("/onboarding" as const) : ("/demo" as const);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2">
            <DPMark />
            <span className="dp-display text-sm font-black uppercase tracking-[0.28em]">DP</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className="size-9 shrink-0"
            >
              {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link to="/auth">Log in</Link>
            </Button>
            <Button asChild size="sm">
              <Link to={startTo}>Start with DP</Link>
            </Button>
          </div>
        </div>
      </header>

      <section className="dp-grain border-b border-border">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 md:grid-cols-[1.15fr_0.85fr] md:py-24">
          <div>
            <p className="dp-kicker">DP · DISC · DISCIP · SD</p>
            <h1 className="dp-display mt-4 text-5xl font-black uppercase leading-[0.95] tracking-tighter sm:text-6xl lg:text-7xl">
              Discipline
              <br />
              is the
              <br />
              programme.
            </h1>
            <p className="mt-6 max-w-xl text-base text-muted-foreground sm:text-lg">
              DP is a coaching platform built for people who are done with hype. Structured
              onboarding, a signed waiver, honest macro targets, training that respects your medical
              history, and a coach who reads every check-in.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="h-12 px-6 text-base font-bold">
                <Link to={startTo}>
                  Start your assessment <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>

              <Button asChild variant="outline" size="lg" className="h-12 px-6">
                <Link to="/auth">Log in</Link>
              </Button>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              The questionnaire comes first. Nothing else opens until it's done.
            </p>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-3 border border-border">
              {[
                { k: "Check-in", v: "Weekly" },
                { k: "Waiver", v: "Signed" },
                { k: "Pricing", v: "PWYW" },
              ].map((s) => (
                <div key={s.k} className="border-r border-border p-4 last:border-r-0">
                  <p className="dp-kicker">{s.k}</p>
                  <p className="dp-display mt-1 text-xl font-black">{s.v}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <p className="dp-kicker">What DP gives you</p>
        <div className="mt-6 grid gap-px border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="bg-card p-6">
              <f.icon className="h-5 w-5 text-foreground" />
              <h2 className="dp-display mt-4 text-base font-bold uppercase tracking-tight">
                {f.title}
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-border">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <div className="border border-border bg-card p-8">
            <p className="dp-kicker">The DP promise</p>
            <p className="dp-display mt-3 text-2xl font-black leading-tight sm:text-3xl">
              “I only get paid by you being disciplined. That's my motive. Cuz I need you to get to
              your goal.”
            </p>
            <p className="mt-4 text-sm text-muted-foreground">
              Pay what you want. Skip it entirely if you need to. The work is the price.
            </p>
            <Button asChild className="mt-6 h-11 px-6 font-bold">
              <Link to={startTo}>Start your assessment</Link>
            </Button>
          </div>
        </div>
      </section>

      <footer className="border-t border-border py-8">
        <div className="mx-auto max-w-6xl px-4 text-xs text-muted-foreground">
          <p className="dp-kicker">DP · DISC · DISCIP · SD</p>
          <p className="mt-2">
            DP provides coaching guidance, not medical care. Always consult a physician before
            starting a new training or nutrition programme.
          </p>
        </div>
      </footer>
    </div>
  );
}
