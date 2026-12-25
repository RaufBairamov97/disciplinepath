import { createFileRoute, Link } from "@tanstack/react-router";
import { SportsWall } from "@/components/dp/sports-wall";
import { useDP } from "@/lib/dp-store";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "DP — Discipline-First Coaching Platform" },
      {
        name: "description",
        content: "Workouts, nutrition and coaching for your sport or goal. Start with a free week.",
      },
      { property: "og:title", content: "DP — Discipline-First Coaching Platform" },
      {
        property: "og:description",
        content: "Workouts, nutrition and coaching for your sport or goal. Start with a free week.",
      },
    ],
  }),
  component: Landing,
});

const MAIN_BUTTON =
  "flex min-h-16 w-full items-center justify-center rounded-full bg-black px-6 text-lg font-semibold text-gold transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black";

const LOGIN_BUTTON =
  "flex min-h-14 items-center justify-center rounded-full bg-neutral-100 font-semibold transition-colors hover:bg-neutral-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black";

function Landing() {
  const { state } = useDP();
  const home = state.user?.role === "coach" ? ("/coach" as const) : ("/dashboard" as const);

  return (
    <main className="flex h-dvh min-h-[36rem] flex-col bg-white text-black lg:grid lg:grid-cols-[1.7fr_1fr]">
      <SportsWall className="min-h-0 flex-1 lg:h-full" />

      <div className="flex flex-col px-6 pb-4 pt-5 lg:justify-center lg:px-12 lg:py-10 xl:px-16">
        <h1 className="dp-wide mb-4 text-3xl lg:mb-10 lg:text-[clamp(2.5rem,3.6vw,4rem)]">
          One discipline. Every sport.
        </h1>

        {state.user ? (
          <Link to={home} className={MAIN_BUTTON}>
            Open my training
          </Link>
        ) : (
          <>
            <Link to="/demo" className={MAIN_BUTTON}>
              Start free week
            </Link>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Link to="/auth" className={LOGIN_BUTTON}>
                Client login
              </Link>
              <Link to="/coach-login" className={LOGIN_BUTTON}>
                Coach login
              </Link>
            </div>
          </>
        )}

        <p className="text-center text-sm text-neutral-600 max-lg:pt-3 lg:mt-6">
          App download coming soon
        </p>
        <p className="flex justify-center gap-5 text-sm text-neutral-600 lg:mt-2">
          <Link to="/terms" className="flex min-h-11 items-center hover:underline">
            Terms
          </Link>
          <Link to="/privacy" className="flex min-h-11 items-center hover:underline">
            Privacy
          </Link>
        </p>
      </div>
    </main>
  );
}
