import * as React from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DPMark } from "@/components/dp/motivation";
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
      setError("This account doesn't have coach access. Clients sign in on the main page.");
      return;
    }
    toast.success("Welcome, coach");
    navigate({ to: "/coach" });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <form
        onSubmit={submit}
        className="w-full max-w-sm space-y-5 border border-border bg-card p-6"
      >
        <div className="flex items-center gap-2">
          <DPMark />
          <span className="dp-display text-sm font-black uppercase tracking-[0.2em]">DP Coach</span>
        </div>
        <div>
          <h1 className="dp-display text-2xl font-black uppercase">Coach portal</h1>
          <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5" /> Coaches and admins only
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="ce">Email</Label>
          <Input
            id="ce"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="cp">Password</Label>
          <Input
            id="cp"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <div className="flex justify-between gap-2">
            <SignInHelp />
            <ForgotPassword />
          </div>
        </div>
        {error && (
          <p role="alert" className="text-xs font-medium">
            {error}
          </p>
        )}
        <Button type="submit" className="w-full font-bold" disabled={busy}>
          {busy ? "Signing in…" : "Enter coach portal"}
        </Button>
        <Link
          to="/auth"
          className="block text-center text-xs text-muted-foreground hover:text-foreground"
        >
          Not a coach? Client sign-in
        </Link>
      </form>
    </div>
  );
}
