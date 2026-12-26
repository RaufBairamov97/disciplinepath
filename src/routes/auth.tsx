import * as React from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { MAIN_BUTTON, PlainField, SOFT_BUTTON, SplitScreen } from "@/components/dp/plain";
import { ForgotPassword } from "@/components/dp/forgot-password";
import { SignInHelp } from "@/components/dp/signin-help";
import { useDP } from "@/lib/dp-store";
import { hasAccess } from "@/lib/dp-access";
import { supabase } from "@/integrations/supabase/client";
import { ON_LOVABLE } from "@/lib/host";
import {
  socialLogin,
  socialLoginFailed,
  useSocialLogins,
  type SocialProvider,
} from "@/lib/social-login";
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
  validateSearch: (search: Record<string, unknown>): { redirect?: "demo" | "start" } => {
    const redirect = search["redirect"];
    return redirect === "demo" || redirect === "start" ? { redirect } : {};
  },
  component: AuthPage,
});

function AuthPage() {
  const { state, ready, authReady } = useDP();
  const navigate = useNavigate();
  const { redirect } = Route.useSearch();
  const socialLogins = useSocialLogins();
  const toResults = redirect === "demo";
  const returnUrl = () =>
    `${window.location.origin}/auth${redirect ? `?redirect=${redirect}` : ""}`;
  const [busy, setBusy] = React.useState<string | null>(null);
  const [tab, setTab] = React.useState<"login" | "signup">(redirect ? "signup" : "login");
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

  // Read before Supabase clears the address.
  React.useEffect(() => {
    if (socialLoginFailed()) toast.error("Sign-in failed", { description: "Please try again." });
  }, []);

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

  const social = async (provider: SocialProvider) => {
    setBusy(provider);
    const result = await socialLogin(
      provider,
      // This page sends each person on to the right place.
      redirect || !ON_LOVABLE ? returnUrl() : window.location.origin,
    );
    if (result.error) {
      setBusy(null);
      toast.error("Sign-in failed", { description: String(result.error) });
      return;
    }
    if (result.redirected) return;
    setBusy(null);
  };

  const joining = tab === "signup";

  return (
    <SplitScreen brandBar>
      <div className="flex flex-1 flex-col lg:justify-center">
        <h1 className="dp-wide text-3xl xl:text-4xl">
          {joining ? "Create your account" : "Login"}
        </h1>

        {!joining && signedUpEmail && (
          <p role="status" className="mt-4 rounded-2xl bg-neutral-100 p-4 text-sm">
            We sent a link to <b className="break-words">{signedUpEmail}</b>. Open it on this
            device, then log in.
          </p>
        )}

        <div className="mt-6">
          {joining ? (
            <CredForm
              key="signup"
              cta="Create account"
              withName
              busy={busy === "password"}
              onSubmit={(email, password, name) => void register(email, password, name)}
            />
          ) : (
            <CredForm
              key="login"
              cta="Log in"
              busy={busy === "password"}
              defaultEmail={signedUpEmail ?? undefined}
              onSubmit={(email, password) => void login(email, password)}
            />
          )}
          {!joining && (
            <div className="mt-3 flex justify-between gap-2">
              <SignInHelp />
              <ForgotPassword />
            </div>
          )}
        </div>

        {socialLogins.length > 0 && (
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {socialLogins.map((provider) => (
              <button
                key={provider}
                type="button"
                className={SOFT_BUTTON}
                disabled={busy !== null}
                onClick={() => void social(provider)}
              >
                {busy === provider
                  ? "Opening…"
                  : provider === "google"
                    ? "Continue with Google"
                    : "Continue with Apple"}
              </button>
            ))}
          </div>
        )}

        <p className="mt-6 text-center">
          {joining ? "Have an account?" : "New here?"}{" "}
          {joining ? (
            <button
              type="button"
              className="min-h-11 font-semibold underline underline-offset-4"
              onClick={() => setTab("login")}
            >
              Log in
            </button>
          ) : (
            <Link
              to="/start"
              className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
            >
              Start free week
            </Link>
          )}
        </p>
        <p className="text-center text-sm text-neutral-600">
          Are you a coach?{" "}
          <Link
            to="/coach-login"
            className="inline-flex min-h-11 items-center underline underline-offset-4"
          >
            Coach login
          </Link>
        </p>
      </div>
    </SplitScreen>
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
        <PlainField
          id="name"
          label="Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
        />
      )}
      <PlainField
        id="email"
        label="Email"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        autoComplete="email"
      />
      <PlainField
        id="password"
        label="Password"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder={withName ? "At least 8 characters" : ""}
        autoComplete={withName ? "new-password" : "current-password"}
        maxLength={128}
      />
      {error && (
        <p role="alert" className="text-sm font-medium">
          {error}
        </p>
      )}
      <button type="submit" className={MAIN_BUTTON} disabled={!valid || busy}>
        {busy ? "One moment…" : cta}
      </button>
    </form>
  );
}
