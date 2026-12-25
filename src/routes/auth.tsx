import * as React from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DPMark } from "@/components/dp/motivation";
import { ForgotPassword } from "@/components/dp/forgot-password";
import { SignInHelp } from "@/components/dp/signin-help";
import { useDP } from "@/lib/dp-store";
import { hasAccess } from "@/lib/dp-access";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { emailSchema, firstIssue, nameSchema, passwordSchema } from "@/lib/dp-validation";

export const Route = createFileRoute("/auth")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Log in or sign up — DP" },
      {
        name: "description",
        content:
          "Access your DP coaching account: log in, create an account or reset your password.",
      },
      { property: "og:title", content: "Log in or sign up — DP" },
      { property: "og:description", content: "Access your DP coaching account." },
    ],
  }),
  validateSearch: (search: Record<string, unknown>): { redirect?: "demo" } =>
    search["redirect"] === "demo" ? { redirect: "demo" } : {},
  component: AuthPage,
});

function AuthPage() {
  const { state, ready, authReady } = useDP();
  const navigate = useNavigate();
  const { redirect } = Route.useSearch();
  const toResults = redirect === "demo";
  const returnUrl = () => `${window.location.origin}/auth${toResults ? "?redirect=demo" : ""}`;
  const [busy, setBusy] = React.useState<string | null>(null);
  const [tab, setTab] = React.useState<"login" | "signup">(toResults ? "signup" : "login");
  const [signedUpEmail, setSignedUpEmail] = React.useState<string | null>(null);

  // Fresh accounts go straight to the subscription/payment step; anyone who has
  // paid (or started the trial) goes directly to the dashboard.
  const nextStep = React.useCallback(() => {
    const c = state.client;
    if (!hasAccess(c.payment)) return "/subscribe" as const;
    return "/dashboard" as const;
  }, [state.client]);

  React.useEffect(() => {
    if (!ready || !authReady || !state.user) return;
    if (state.user.role === "coach") navigate({ to: "/coach" });
    else navigate({ to: toResults ? "/demo" : nextStep() });
  }, [ready, authReady, state.user, navigate, nextStep, toResults]);

  // Real accounts: credentials go to the backend auth service. Coach access is
  // never inferred from the email address.
  const login = async (email: string, password: string) => {
    setBusy("password");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(null);
    if (error) {
      toast.error("Could not log in", { description: error.message });
      return;
    }
    toast.success("Welcome back");
  };

  const register = async (email: string, password: string, name?: string) => {
    setBusy("password");
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: returnUrl(),
        data: name ? { full_name: name } : {},
      },
    });
    setBusy(null);
    if (error) {
      toast.error("Could not create account", { description: error.message });
      return;
    }
    toast.success("Account created", {
      description: "If confirmation is required, check your inbox.",
    });
    // Switch straight to Log in so they can sign in once confirmed.
    setSignedUpEmail(email);
    setTab("login");
  };

  const social = async (provider: "google" | "apple") => {
    setBusy(provider);
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: toResults ? returnUrl() : window.location.origin,
    });
    if (result.error) {
      setBusy(null);
      toast.error("Sign-in failed", { description: String(result.error) });
      return;
    }
    if (result.redirected) return;
    setBusy(null);
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl items-center justify-center px-4 py-4">
          <Link to="/" className="flex items-center gap-2">
            <DPMark />
            <span className="dp-display text-sm font-black uppercase tracking-[0.28em]">DP</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-xl px-4 py-10 sm:py-14">
        <h1 className="dp-display text-center text-3xl font-black uppercase leading-[0.95] tracking-tighter sm:text-4xl lg:text-5xl">
          Show up, sign in, get to work.
        </h1>
        <p className="mx-auto mt-4 max-w-md text-center text-sm text-muted-foreground sm:text-base">
          Your personal protocol for training, nutrition, and accountability. Built for results.
        </p>

        <div className="mt-8 border border-border bg-card">
          <Tabs value={tab} onValueChange={(v) => setTab(v === "signup" ? "signup" : "login")}>
            <TabsList className="grid w-full grid-cols-2 rounded-none border-b border-border bg-surface/60 p-0">
              <TabsTrigger value="login" className="rounded-none py-3">
                Log in
              </TabsTrigger>
              <TabsTrigger value="signup" className="rounded-none py-3">
                Sign up
              </TabsTrigger>
            </TabsList>

            <TabsContent value="login" className="m-0 p-6">
              {signedUpEmail && (
                <div className="mb-4 border border-border bg-surface/60 p-4">
                  <p className="text-sm font-bold uppercase tracking-wide">Account created</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    We sent a confirmation link to{" "}
                    <span className="font-medium text-foreground">{signedUpEmail}</span>. Open it on
                    this device, then log in below.
                  </p>
                </div>
              )}
              <CredForm
                cta="Log in"
                busy={busy === "password"}
                defaultEmail={signedUpEmail ?? undefined}
                onSubmit={(email, password) => void login(email, password)}
              />
              <div className="mt-2 flex justify-between gap-2">
                <SignInHelp />
                <ForgotPassword />
              </div>
              <SocialBlock busy={busy} onPick={social} />
            </TabsContent>

            <TabsContent value="signup" className="m-0 p-6">
              <CredForm
                cta="Create account"
                withName
                busy={busy === "password"}
                onSubmit={(email, password, name) => void register(email, password, name)}
              />
              <SocialBlock busy={busy} onPick={social} />
            </TabsContent>
          </Tabs>
        </div>

        <Button asChild size="lg" className="dp-btn-pulse mt-6 h-12 w-full text-base font-bold">
          <Link to="/demo">Try Demo Access</Link>
        </Button>
      </main>
    </div>
  );
}

function CredForm({
  cta,
  withName,
  busy,
  defaultEmail,
  onSubmit,
}: {
  cta: string;
  withName?: boolean;
  busy?: boolean;
  defaultEmail?: string | undefined;
  onSubmit: (email: string, password: string, name?: string) => void;
}) {
  const [email, setEmail] = React.useState(defaultEmail ?? "");
  const [name, setName] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const valid =
    emailSchema.safeParse(email).success &&
    passwordSchema.safeParse(password).success &&
    (!withName || name.trim().length === 0 || nameSchema.safeParse(name).success);

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const parsedEmail = emailSchema.safeParse(email);
        const parsedPassword = passwordSchema.safeParse(password);
        if (!parsedEmail.success) {
          setError(firstIssue(parsedEmail.error, "Enter a valid email address."));
          return;
        }
        if (!parsedPassword.success) {
          setError(firstIssue(parsedPassword.error, "Passwords need at least 8 characters."));
          return;
        }
        setError(null);
        const cleanName = name.trim() ? nameSchema.safeParse(name) : null;
        onSubmit(
          parsedEmail.data,
          parsedPassword.data,
          cleanName?.success ? cleanName.data : undefined,
        );
      }}
    >
      {withName && (
        <div className="space-y-2">
          <Label htmlFor="name">Full name</Label>
          <Input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
          />
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor={`email-${cta}`}>Email</Label>
        <Input
          id={`email-${cta}`}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@email.com"
          autoComplete="email"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`pw-${cta}`}>Password</Label>
        <Input
          id={`pw-${cta}`}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="At least 8 characters"
          autoComplete="new-password"
          maxLength={128}
        />
      </div>
      {error && (
        <p role="alert" className="text-xs font-medium text-foreground">
          {error}
        </p>
      )}
      <Button
        type="submit"
        className="dp-btn-pulse h-11 w-full font-bold"
        disabled={!valid || busy}
      >
        {busy ? "Working…" : cta}
      </Button>
    </form>
  );
}

function SocialBlock({
  busy,
  onPick,
}: {
  busy: string | null;
  onPick: (p: "google" | "apple") => void;
}) {
  return (
    <div className="mt-6">
      <div className="flex items-center gap-3">
        <span className="h-px flex-1 bg-border" />
        <span className="dp-kicker">or</span>
        <span className="h-px flex-1 bg-border" />
      </div>
      <div className="mt-4 grid gap-2">
        <Button
          variant="outline"
          className="h-11"
          disabled={busy !== null}
          onClick={() => onPick("google")}
        >
          {busy === "google" ? "Connecting…" : "Continue with Google"}
        </Button>
        <Button
          variant="outline"
          className="h-11"
          disabled={busy !== null}
          onClick={() => onPick("apple")}
        >
          {busy === "apple" ? "Connecting…" : "Continue with Apple"}
        </Button>
      </div>
      <Link
        to="/coach-login"
        className="mt-6 block text-center text-xs text-muted-foreground hover:text-foreground"
      >
        Coach? Sign in to the coach portal
      </Link>
    </div>
  );
}
