import { createFileRoute, Link } from "@tanstack/react-router";
import { DPMark } from "@/components/dp/motivation";

export const Route = createFileRoute("/terms")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Terms of Service — DP" },
      {
        name: "description",
        content:
          "DP Terms of Service: coaching guidance, not medical care; your responsibilities, subscriptions, data and liability.",
      },
      { property: "og:title", content: "Terms of Service — DP" },
      {
        property: "og:description",
        content: "The terms that govern your use of DP, the discipline-first coaching platform.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TermsPage,
});

const SECTIONS: { title: string; body: string[] }[] = [
  {
    title: "1. Coaching guidance, not medical care",
    body: [
      "DP provides fitness and nutrition coaching guidance only. DP is not a medical provider, and nothing in the app is medical advice, diagnosis or treatment.",
      "Always consult a qualified physician before starting a new training or nutrition programme, and immediately stop any activity that causes pain, dizziness or shortness of breath.",
    ],
  },
  {
    title: "2. Your responsibilities",
    body: [
      "You agree that the information you provide in your assessment, check-ins and messages is accurate and complete to the best of your knowledge.",
      "You are responsible for training within your limits. Follow the guidance of your coach and never ignore warnings from your medical team.",
    ],
  },
  {
    title: "3. Accounts and access",
    body: [
      "You are responsible for keeping your sign-in credentials confidential and for all activity under your account.",
      "Full access to training plans, check-ins and messaging is unlocked only after you complete onboarding, sign the liability waiver and (if you choose a paid plan) activate your subscription.",
    ],
  },
  {
    title: "4. Subscriptions and payments",
    body: [
      "Your first plan starts with a 7-day free week. You add a card to start it and pay nothing that day. When the free week ends, your card is charged the monthly price of the plan you picked, and again every month until you cancel. One free week per person.",
      "Coaching and in-person sessions open when the free week ends and your plan is paid.",
      "You can cancel any time under Billing in Settings. Cancel before the free week ends and you pay nothing. Cancel later and your plan stays open until the end of the month you paid for.",
      "If you move to a bigger plan, you pay the difference for the rest of the month right away. If you move to a smaller one, the difference comes off your next bill.",
      "Payments are not refunded except where the law requires it.",
    ],
  },
  {
    title: "5. Your data and privacy",
    body: [
      "Your assessment answers, waiver signature, check-ins and messages are stored to run the service and are visible to you and, where relevant, your coach.",
      "You can export or permanently erase your data at any time from the Privacy & data page. See the Privacy Policy for the full picture.",
    ],
  },
  {
    title: "6. Limitation of liability",
    body: [
      "To the maximum extent permitted by law, DP is not liable for any injury, loss or damage arising from your use of the app or your participation in any training or nutrition programme.",
      "By signing the liability waiver and using DP, you accept full responsibility for your own health and training decisions.",
    ],
  },
  {
    title: "7. Changes to these terms",
    body: [
      "DP may update these terms from time to time. Continued use of the app after a change means you accept the updated terms.",
      "Questions? Message your coach from inside the app.",
    ],
  },
];

function TermsPage() {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
          <Link to="/" className="flex items-center gap-2">
            <DPMark />
            <span className="dp-display text-sm font-black uppercase tracking-[0.28em]">DP</span>
          </Link>
          <Link to="/" className="text-xs font-medium text-muted-foreground hover:text-foreground">
            Back to home
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-12">
        <p className="dp-kicker">Legal</p>
        <h1 className="dp-display mt-3 text-3xl font-black uppercase tracking-tight sm:text-4xl">
          Terms of Service
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Effective 2026 · Copyright ©2026 DP. All rights reserved.
        </p>

        <div className="mt-10 space-y-8">
          {SECTIONS.map((s) => (
            <section key={s.title}>
              <h2 className="dp-display text-base font-bold uppercase tracking-tight">{s.title}</h2>
              {s.body.map((p, i) => (
                <p key={i} className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {p}
                </p>
              ))}
            </section>
          ))}
        </div>
      </main>

      <footer className="border-t border-border py-8">
        <div className="mx-auto max-w-3xl px-4 text-xs text-muted-foreground">
          <p className="dp-kicker">DP · DISC · DISCIP · SD</p>
          <p className="mt-2">Copyright ©2026 DP. All rights reserved.</p>
          <p className="mt-2 flex flex-wrap gap-x-3">
            <Link to="/terms" className="underline underline-offset-2 hover:text-foreground">
              Terms of Service
            </Link>
            <Link to="/privacy" className="underline underline-offset-2 hover:text-foreground">
              Privacy Policy
            </Link>
          </p>
        </div>
      </footer>
    </div>
  );
}
