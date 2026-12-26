import * as React from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { MAIN_BUTTON, PlainField, SplitScreen } from "@/components/dp/plain";
import { ForgotPassword } from "@/components/dp/forgot-password";
import { SignInHelp } from "@/components/dp/signin-help";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/coach-login")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Coach portal sign-in — DP" },
      {
        name: "description",
        content: "Private sign-in for DP coaches to manage clients, plans, schedules and messages.",
      },
      { property: "og:title", content: "Coach portal sign-in — DP" },
      { property: "og:description", content: "Private sign-in for DP coaches." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CoachLogin,
});

async function isCoach(userId: string) {
  const { data } = await supabase.from("user_roles").select("role").eq("user_id", userId);
  return (data ?? []).some((r) => r.role === "coach" || r.role === "admin");
}

function CoachLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      if (data.user && (await isCoach(data.user.id))) navigate({ to: "/coach" });
    });
  }, [navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user) {
      setBusy(false);
      setError(error?.message ?? "Could not sign in");
      return;
    }
    if (!(await isCoach(data.user.id))) {
      await supabase.auth.signOut();
      setBusy(false);
      setError("This account doesn't have coach access. Use the client login instead.");
      return;
    }
    toast.success("Welcome, coach");
    navigate({ to: "/coach" });
  };

  return (
    <SplitScreen brandBar>
      <form onSubmit={submit} className="flex flex-1 flex-col lg:justify-center">
        <h1 className="dp-wide text-3xl xl:text-4xl">Coach login</h1>
        <div className="mt-6 space-y-4">
          <PlainField
            id="ce"
            label="Email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
          <PlainField
            id="cp"
            label="Password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
          {error && (
            <p role="alert" className="text-sm font-medium">
              {error}
            </p>
          )}
          <button type="submit" className={MAIN_BUTTON} disabled={busy}>
            {busy ? "One moment…" : "Log in"}
          </button>
        </div>
        <div className="mt-3 flex justify-between gap-2">
          <SignInHelp />
          <ForgotPassword />
        </div>
        <p className="mt-6 text-center text-sm text-neutral-600">
          Not a coach?{" "}
          <Link
            to="/auth"
            className="inline-flex min-h-11 items-center underline underline-offset-4"
          >
            Client login
          </Link>
        </p>
      </form>
    </SplitScreen>
  );
}
