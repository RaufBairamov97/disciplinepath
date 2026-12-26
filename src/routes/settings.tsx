import { setLang, useT } from "@/lib/i18n";
import * as React from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  Bell,
  Camera,
  Check,
  CreditCard,
  Dumbbell,
  Globe,
  KeyRound,
  Moon,
  ShieldAlert,
  Sliders,
  Sun,
  Trash2,
  User,
  Utensils,
} from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { AppShell } from "@/components/dp/app-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { eraseSharedData } from "@/lib/coaching";
import { useDP } from "@/lib/dp-store";
import { useTheme } from "@/lib/theme";
import { enablePush } from "@/lib/push-client";
import { isTrial, trialDaysLeft } from "@/lib/dp-access";
import { useBilling } from "@/hooks/use-billing";
import { createStripePortal } from "@/lib/stripe.functions";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

const dateOf = (at: string | null | undefined) =>
  at
    ? new Date(at).toLocaleDateString([], { month: "long", day: "numeric" })
    : "the end of the week";

export const Route = createFileRoute("/settings")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Settings — DP" },
      {
        name: "description",
        content:
          "Manage your profile, reminders, appearance, security, privacy and subscription for your DP coaching account.",
      },
      { property: "og:title", content: "Settings — DP" },
      {
        property: "og:description",
        content: "Profile, reminders, security, privacy and billing for DP.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

const PUSH_MESSAGES: Record<string, string> = {
  registered: "Reminders on. You'll get a nudge at your chosen times.",
  "not-configured": "Reminders aren't switched on for this app yet.",
  unsupported: "This browser can't receive reminders.",
  "open-in-new-tab": "Open DP in its own browser tab, then turn reminders on.",
  denied: "Your browser blocked notifications. Allow them in site settings and try again.",
  error: "Couldn't turn reminders on. Please try again.",
};

type TabId = "preferences" | "profile" | "account" | "billing" | "appearance" | "privacy";

const TABS: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "preferences", label: "Preferences", icon: Sliders },
  { id: "profile", label: "Profile", icon: User },
  { id: "account", label: "Account & Security", icon: KeyRound },
  { id: "billing", label: "Billing Summary", icon: CreditCard },
  { id: "appearance", label: "Appearance", icon: Sun },
  { id: "privacy", label: "Privacy & Data", icon: ShieldAlert },
];

/** Extra preferences that live on this device (no backend behind them yet). */
type LocalPrefs = {
  avatar: string | null;
  username: string;
  bio: string;
  timezone: string;
  language: "EN" | "FR" | "ES";
  workoutReminders: boolean;
  mealReminders: boolean;
  workoutTime: string;
  mealTime: string;
  visibility: "private" | "coach" | "public";
};

const PREFS_KEY = "dp_settings_v1";

const defaultPrefs: LocalPrefs = {
  avatar: null,
  username: "",
  bio: "",
  timezone: "Auto (device)",
  language: "EN",
  workoutReminders: true,
  mealReminders: true,
  workoutTime: "08:00",
  mealTime: "12:30",
  visibility: "coach",
};

function loadPrefs(): LocalPrefs {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (raw) return { ...defaultPrefs, ...(JSON.parse(raw) as Partial<LocalPrefs>) };
  } catch {
    /* unavailable storage — defaults */
  }
  return defaultPrefs;
}

function passwordStrength(pass: string) {
  if (!pass) return { score: 0, label: "None", color: "bg-muted" };
  let score = 0;
  if (pass.length >= 8) score++;
  if (/[A-Z]/.test(pass)) score++;
  if (/[0-9]/.test(pass)) score++;
  if (/[^A-Za-z0-9]/.test(pass)) score++;
  if (score <= 1) return { score: 25, label: "Weak", color: "bg-destructive" };
  if (score === 2) return { score: 50, label: "Fair", color: "bg-amber-500" };
  if (score === 3) return { score: 75, label: "Good", color: "bg-blue-500" };
  return { score: 100, label: "Strong", color: "bg-emerald-500" };
}

function Toggle({
  on,
  onChange,
  label,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={cn(
        "relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors",
        on ? "bg-foreground" : "bg-muted",
      )}
    >
      <span
        className={cn(
          "pointer-events-none inline-block h-6 w-6 transform rounded-full bg-background shadow ring-0 transition",
          on ? "translate-x-5" : "translate-x-0",
        )}
      />
    </button>
  );
}

function SettingsPage() {
  const { state, exportData, eraseAllData } = useDP();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const portal = useServerFn(createStripePortal);
  const billing = useBilling().data;

  const [activeTab, setActiveTab] = React.useState<TabId>("preferences");
  const [prefs, setPrefs] = React.useState<LocalPrefs>(defaultPrefs);
  const [prefsLoaded, setPrefsLoaded] = React.useState(false);

  const [name, setName] = React.useState(state.user?.name ?? "");
  const [savingName, setSavingName] = React.useState(false);
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [changingPassword, setChangingPassword] = React.useState(false);
  const [enabling, setEnabling] = React.useState(false);
  const [openingPortal, setOpeningPortal] = React.useState(false);

  React.useEffect(() => {
    setPrefs(loadPrefs());
    setPrefsLoaded(true);
  }, []);

  React.useEffect(() => {
    if (!prefsLoaded) return;
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      /* storage full (large avatar) — keep in memory */
    }
  }, [prefs, prefsLoaded]);

  const t = useT();
  const setPref = <K extends keyof LocalPrefs>(key: K, value: LocalPrefs[K]) =>
    setPrefs((p) => ({ ...p, [key]: value }));

  const strength = passwordStrength(newPassword);
  const payment = state.client.payment;
  const onTrial = payment?.status === "paid" && isTrial(payment);

  const saveName = async () => {
    const trimmed = name.trim().slice(0, 80);
    if (!trimmed) {
      toast.error("Name cannot be empty.");
      return;
    }
    setSavingName(true);
    const { error } = await supabase.auth.updateUser({ data: { full_name: trimmed } });
    setSavingName(false);
    if (error) toast.error("Couldn't save your name. Please try again.");
    else toast.success("Profile saved.");
  };

  const changePassword = async () => {
    if (newPassword.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords don't match.");
      return;
    }
    setChangingPassword(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setChangingPassword(false);
    if (error) toast.error("Couldn't update your password. Try logging in again first.");
    else {
      toast.success("Password updated.");
      setNewPassword("");
      setConfirmPassword("");
    }
  };

  const turnOnReminders = async () => {
    setEnabling(true);
    const result = await enablePush();
    setEnabling(false);
    const message = PUSH_MESSAGES[result.status] ?? PUSH_MESSAGES["error"]!;
    if (result.status === "registered") toast.success(message);
    else toast.error(message);
  };

  const onAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 500_000) {
      toast.error("Please pick an image under 500 KB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setPref("avatar", String(reader.result));
    reader.readAsDataURL(file);
  };

  const downloadData = () => {
    const blob = new Blob([exportData()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "dp-data-export.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const deleteAccount = async () => {
    if (!window.confirm("Delete your account and erase all data? This cannot be undone.")) return;
    try {
      await eraseSharedData();
    } catch {
      toast.error("Some of your data could not be erased. Please try again.");
      return;
    }
    eraseAllData();
    navigate({ to: "/auth" });
  };

  const openPortal = async () => {
    setOpeningPortal(true);
    try {
      const { url } = await portal();
      window.location.assign(url);
    } catch {
      setOpeningPortal(false);
      toast.error("Couldn't open billing. You may not have an active membership yet.");
    }
  };

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-5xl px-4 py-6">
        <div className="border-b border-border pb-5">
          <h1 className="dp-h2">{t("App Settings")}</h1>
          <p className="dp-body">
            {t("Control workout and meal reminders, profile, preferences, security and billing.")}
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Sidebar navigation */}
          <aside className="lg:col-span-3">
            <nav className="flex gap-1.5 overflow-x-auto pb-2 lg:flex-col lg:pb-0">
              {TABS.map(({ id, label, icon: Icon }) => {
                const isActive = activeTab === id;
                return (
                  <button
                    key={id}
                    onClick={() => setActiveTab(id)}
                    className={cn(
                      "flex w-full items-center gap-3 whitespace-nowrap rounded-md px-4 py-3 text-left text-sm font-medium transition-colors",
                      isActive
                        ? "bg-foreground text-background"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{t(label)}</span>
                  </button>
                );
              })}
            </nav>
          </aside>

          <main className="space-y-6 lg:col-span-9">
            {/* PREFERENCES */}
            {activeTab === "preferences" && (
              <>
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Globe className="h-4 w-4" /> {t("Application language")}
                    </CardTitle>
                    <CardDescription>{t("Interface language.")}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid max-w-md grid-cols-3 gap-3">
                      {(
                        [
                          { code: "EN", label: "English" },
                          { code: "FR", label: "Français" },
                          { code: "ES", label: "Español" },
                        ] as const
                      ).map((item) => (
                        <button
                          key={item.code}
                          type="button"
                          onClick={() => {
                            setPref("language", item.code);
                            setLang(item.code);
                          }}
                          className={cn(
                            "rounded-md border p-3.5 text-center transition-colors",
                            prefs.language === item.code
                              ? "border-foreground bg-muted font-bold"
                              : "border-border text-muted-foreground hover:border-foreground/40",
                          )}
                        >
                          <div className="text-base font-extrabold">{item.code}</div>
                          <div className="mt-0.5 text-xs font-normal text-muted-foreground">
                            {item.label}
                          </div>
                        </button>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Bell className="h-4 w-4" /> {t("Fitness reminders")}
                    </CardTitle>
                    <CardDescription>Daily nudges for training and meals.</CardDescription>
                  </CardHeader>
                  <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-md border border-border p-5">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="rounded-md bg-muted p-2.5">
                            <Dumbbell className="h-5 w-5" />
                          </div>
                          <div>
                            <p className="text-sm font-bold">Workout reminders</p>
                            <p className="text-xs text-muted-foreground">Daily routine nudge</p>
                          </div>
                        </div>
                        <Toggle
                          on={prefs.workoutReminders}
                          onChange={(v) => setPref("workoutReminders", v)}
                          label="Workout reminders"
                        />
                      </div>
                    </div>

                    <div className="rounded-md border border-border p-5">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="rounded-md bg-muted p-2.5">
                            <Utensils className="h-5 w-5" />
                          </div>
                          <div>
                            <p className="text-sm font-bold">Meal reminders</p>
                            <p className="text-xs text-muted-foreground">Log your meals</p>
                          </div>
                        </div>
                        <Toggle
                          on={prefs.mealReminders}
                          onChange={(v) => setPref("mealReminders", v)}
                          label="Meal reminders"
                        />
                      </div>
                    </div>

                    <div className="sm:col-span-2">
                      <Button
                        variant="outline"
                        onClick={() => void turnOnReminders()}
                        disabled={enabling}
                        className="min-h-11"
                      >
                        <Bell className="mr-2 h-4 w-4" />
                        {enabling ? "Turning on…" : "Turn on push reminders"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </>
            )}

            {/* PROFILE */}
            {activeTab === "profile" && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Profile details</CardTitle>
                  <CardDescription>How you appear across DP and to your coach.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="flex items-center gap-4">
                    <div className="relative">
                      {prefs.avatar ? (
                        <img
                          src={prefs.avatar}
                          alt="Profile photo"
                          className="h-20 w-20 rounded-full border border-border object-cover"
                        />
                      ) : (
                        <div className="flex h-20 w-20 items-center justify-center rounded-full border border-border bg-muted text-2xl font-black">
                          {(state.user?.name ?? "D").slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <label
                        htmlFor="avatar-upload"
                        className="absolute -bottom-1 -right-1 cursor-pointer rounded-full border border-border bg-foreground p-1.5 text-background"
                      >
                        <Camera className="h-3.5 w-3.5" />
                      </label>
                      <input
                        id="avatar-upload"
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={onAvatarChange}
                      />
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Profile photo, stored on this device.
                      <br />
                      Square images under 500 KB work best.
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <Label htmlFor="full-name">Full name</Label>
                      <Input
                        id="full-name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        maxLength={80}
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="username">Username</Label>
                      <Input
                        id="username"
                        value={prefs.username}
                        onChange={(e) =>
                          setPref(
                            "username",
                            e.target.value.replace(/[^a-z0-9_.]/gi, "").slice(0, 30),
                          )
                        }
                        placeholder="e.g. alexmorgan"
                        className="mt-1"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Label htmlFor="bio">Bio</Label>
                      <Input
                        id="bio"
                        value={prefs.bio}
                        onChange={(e) => setPref("bio", e.target.value.slice(0, 160))}
                        placeholder="A line about you"
                        maxLength={160}
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="timezone">Timezone</Label>
                      <Input
                        id="timezone"
                        value={prefs.timezone}
                        onChange={(e) => setPref("timezone", e.target.value.slice(0, 40))}
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label>Email</Label>
                      <Input value={state.user?.email ?? ""} disabled className="mt-1" />
                    </div>
                  </div>

                  <Button
                    onClick={() => void saveName()}
                    disabled={savingName}
                    className="min-h-11"
                  >
                    {savingName ? "Saving…" : "Save profile"}
                  </Button>
                </CardContent>
              </Card>
            )}

            {/* ACCOUNT & SECURITY */}
            {activeTab === "account" && (
              <>
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Change password</CardTitle>
                    <CardDescription>At least 8 characters.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <Label htmlFor="new-password">New password</Label>
                        <Input
                          id="new-password"
                          type="password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className="mt-1"
                        />
                      </div>
                      <div>
                        <Label htmlFor="confirm-password">Confirm password</Label>
                        <Input
                          id="confirm-password"
                          type="password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className="mt-1"
                        />
                      </div>
                    </div>
                    {newPassword && (
                      <div className="space-y-1">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className={cn("h-full transition-all", strength.color)}
                            style={{ width: `${strength.score}%` }}
                          />
                        </div>
                        <p className="text-xs text-muted-foreground">{strength.label}</p>
                      </div>
                    )}
                    <Button
                      onClick={() => void changePassword()}
                      disabled={changingPassword}
                      className="min-h-11"
                    >
                      {changingPassword ? "Updating…" : "Update password"}
                    </Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Two-factor authentication</CardTitle>
                    <CardDescription>
                      Extra sign-in protection. Coming soon to DP accounts.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between">
                      <p className="text-sm text-muted-foreground">Not available yet</p>
                      <Toggle
                        on={false}
                        onChange={() => toast.info("2FA is coming soon.")}
                        label="Two-factor authentication"
                      />
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Active session</CardTitle>
                    <CardDescription>This device is signed in right now.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-3 text-sm">
                      <KeyRound className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="font-semibold">This device</p>
                        <p className="text-xs text-muted-foreground">
                          {state.user?.email} · current session
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </>
            )}

            {/* BILLING */}
            {activeTab === "billing" && (
              <>
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Your plan</CardTitle>
                    <CardDescription>Membership status and renewal.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {onTrial ? (
                      <div className="flex items-center gap-3 rounded-md border border-border p-4">
                        <Check className="h-5 w-5" />
                        <div>
                          <p className="text-sm font-bold">
                            Free week: {trialDaysLeft(payment!)} days left
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {billing?.ending
                              ? "Cancelled. You will not be charged."
                              : `Then $${payment!.amount} a month from ${dateOf(billing?.periodEnd)}. Cancel before then and you pay nothing.`}
                          </p>
                        </div>
                      </div>
                    ) : payment?.status === "paid" ? (
                      <div className="flex items-center gap-3 rounded-md border border-border p-4">
                        <Check className="h-5 w-5" />
                        <div>
                          <p className="text-sm font-bold">
                            Active membership{payment.amount ? ` · $${payment.amount}/month` : ""}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {billing?.periodEnd
                              ? `${billing.ending ? "Ends" : "Renews"} ${dateOf(billing.periodEnd)}`
                              : "Set by your coach."}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        No active membership. Subscribe to unlock the full app.
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="outline"
                        onClick={() => void openPortal()}
                        disabled={openingPortal}
                        className="min-h-11"
                      >
                        <CreditCard className="mr-2 h-4 w-4" />
                        {openingPortal ? "Opening…" : "Manage billing & invoices"}
                      </Button>
                      <Link
                        to="/subscribe"
                        search={{ change: true }}
                        className="dp-btn dp-btn-ghost"
                      >
                        Change plan
                      </Link>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Card details, invoices and cancellation are handled securely in the Stripe
                      billing portal.
                    </p>
                  </CardContent>
                </Card>
              </>
            )}

            {/* APPEARANCE */}
            {activeTab === "appearance" && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Appearance</CardTitle>
                  <CardDescription>
                    DP is built for deep dark. Light mode is available if you need it.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid max-w-md grid-cols-2 gap-3">
                    {(
                      [
                        { id: "dark", label: "Dark", icon: Moon },
                        { id: "light", label: "Light", icon: Sun },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setTheme(opt.id)}
                        className={cn(
                          "flex items-center gap-3 rounded-md border p-4 transition-colors",
                          theme === opt.id
                            ? "border-foreground bg-muted font-bold"
                            : "border-border text-muted-foreground hover:border-foreground/40",
                        )}
                      >
                        <opt.icon className="h-4 w-4" />
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* PRIVACY & DATA */}
            {activeTab === "privacy" && (
              <>
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Profile visibility</CardTitle>
                    <CardDescription>Who can see your profile details.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid max-w-lg grid-cols-3 gap-3">
                      {(
                        [
                          { id: "private", label: "Only me" },
                          { id: "coach", label: "My coach" },
                          { id: "public", label: "Everyone" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPref("visibility", opt.id)}
                          className={cn(
                            "rounded-md border p-3 text-center text-sm transition-colors",
                            prefs.visibility === opt.id
                              ? "border-foreground bg-muted font-bold"
                              : "border-border text-muted-foreground hover:border-foreground/40",
                          )}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Your data</CardTitle>
                    <CardDescription>Export everything DP stores about you.</CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={downloadData} className="min-h-11">
                      Export my data
                    </Button>
                    <Link to="/privacy" className="dp-btn dp-btn-ghost">
                      Privacy policy & controls
                    </Link>
                  </CardContent>
                </Card>

                <Card className="border-destructive/40">
                  <CardHeader>
                    <CardTitle className="text-base text-destructive">Danger zone</CardTitle>
                    <CardDescription>
                      Permanently delete your account and erase all data. This cannot be undone.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button
                      variant="destructive"
                      onClick={() => void deleteAccount()}
                      className="min-h-11"
                    >
                      <Trash2 className="mr-2 h-4 w-4" /> Delete my account
                    </Button>
                  </CardContent>
                </Card>
              </>
            )}
          </main>
        </div>
      </div>
    </AppShell>
  );
}
